import { Component, booleanAttribute, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DeckTileSummary, formatIsoDate } from '../../core/decks';
import { DeckMark } from '../deck-mark';
import { Icon } from '../icon';
import { CardArt } from './card-art';
import { localDateText } from './local-date';
import { DeckStatusChip } from './deck-status-chip';
import { LockBadge } from './lock-badge';
import { HiddenBadge } from './hidden-badge';
import type { OwnershipState } from './ownership';

let nextId = 0;

/** OWN-103 ban flag lines: "1 banned card" / "3 banned cards"; "1 card banned from Dec 15, 2026". */
export function banFlagLines(bans: DeckTileSummary['bans']): { kind: 'banned' | 'upcoming'; text: string }[] {
  if (!bans) return [];
  const out: { kind: 'banned' | 'upcoming'; text: string }[] = [];
  if (bans.banned > 0) out.push({ kind: 'banned', text: `${bans.banned} banned ${bans.banned === 1 ? 'card' : 'cards'}` });
  if (bans.upcoming > 0 && bans.upcomingFrom) {
    const n = bans.upcoming;
    out.push({ kind: 'upcoming', text: `${n} ${n === 1 ? 'card' : 'cards'} banned from ${formatIsoDate(bans.upcomingFrom)}` });
  }
  return out;
}

/** OWN-100 (b), (e), (f): the Legend art's treatment from the deck fill; no value → full colour, no fill. */
export function deckArtState(fill: number | null): { state: OwnershipState; fill: number } {
  if (fill === null || fill >= 1) return { state: 'full', fill: 1 };
  if (fill <= 0) return { state: 'none', fill: 0 };
  return { state: 'partial', fill };
}

/**
 * SPEC-005 OWN-002 deck tile ([[Decks Components]] §2): one link to `/decks/:id` (RJ 2026-11-25). Everything comes
 * from the engine's `DeckTileSummary` (OWN-073); nothing is recomputed here.
 * - **Art** (OWN-100, OWN-082): the Legend's thumbnail, decorative, lazy, filled left to right by the whole deck
 *   (`completionFill`, A of R), with the deck mark when there is no Legend. Ownership unavailable or R = 0: no fill.
 * - **Completion %** (OWN-101): `completionPercent` under the art, "51%", 16px 600 like the deck name (RJ 2026-11-26,
 *   H-392 (c)). The visible % is aria-hidden; its words "51 percent of copies available" ("… locked in" in a locked
 *   deck) sit in the details after the copies line, so the link's description carries them (H-465 (2)). Nothing
 *   when null.
 * - name + "Read-only" tag (DECK-091), source line (OWN-003), player (OWN-104), the ownership chip, the lock badge
 *   ("Locked" for a fully locked deck only, SHARE-041 v0.6, no date; kept while ownership is unavailable, SHARE-053
 *   (b)) and the copies line (OWN-102). A locked deck (group `locked`) has no ownership chip, only the badge; a
 *   partly locked deck has no badge. Then the legality
 *   label (OWN-004), ban flag (OWN-103) and "Updated <date>" (OWN-090).
 * Screen readers hear "Kennen Tempo, link" then the details (name = `aria-labelledby`, rest = `aria-describedby`).
 */
@Component({
  selector: 'app-deck-tile',
  imports: [RouterLink, CardArt, DeckMark, DeckStatusChip, LockBadge, HiddenBadge, Icon],
  template: `
    @let s = summary();
    <a
      class="deck-tile lift"
      [routerLink]="link() ?? ['/decks', s.deckId]"
      [attr.aria-labelledby]="nameId"
      [attr.aria-describedby]="detailsId"
    >
      <div class="art-col">
        @if (s.legend; as legend) {
          <app-card-art
            class="art"
            [class.art--dim]="art().state !== 'full'"
            [name]="legend.name"
            [imageUrl]="legend.imageUrl"
            [state]="art().state"
            [fill]="art().fill"
            [eager]="eager()"
            decorative
            animateChange
          />
        } @else {
          <div class="mark-box"><app-deck-mark class="mark" /></div>
        }
        @if (s.completionPercent !== null) {
          <!-- H-465 (2): the spoken form sits in the details (after the copies line), inside aria-describedby. -->
          <p class="percent" aria-hidden="true">{{ s.completionPercent }}%</p>
        }
      </div>
      <div class="body">
        <!-- H-1422 (Decks finding 6): an h2 on Decks, under the page's h1 (no level skipped); h3 elsewhere. -->
        <div class="name" role="heading" [attr.aria-level]="headingLevel()" [id]="nameId">
          <span class="name-text">{{ s.name }}</span>
          @if (s.readOnly) {
            <span class="tag">Read-only</span>
          }
        </div>
        <div class="details" [id]="detailsId">
          @if (!friend() && s.sourceTitle) {
          <p class="source" [title]="s.sourceLine">
            <!-- OWN-003 v0.42 (H-1212): the dates on a muted second line (the whole line is muted here). -->
            <span class="source-text">{{ s.sourceTitle }}@if (s.sourceDates) {<span class="visually-hidden sr-zero">, </span><span class="source-dates">{{ s.sourceDates }}</span>}</span>
            @if (s.edited) {
              <!-- OWN-124 (H-711): right after the source line. -->
              <span class="edited-chip"><app-icon name="edit" /><span aria-hidden="true">Edited</span><span class="visually-hidden">Edited after adding from the tournament</span></span>
            }
          </p>
          }
          @if (s.pilot) {
            <p class="pilot">{{ s.pilot }}</p>
          }
          <p class="ownership">
            <!-- RJ 2026-11-25: the lock is its own badge next to the ownership chip (no date on the tile). -->
            <app-deck-status-chip [filter]="s.ownershipFilter" />
            <app-lock-badge [label]="s.lockBadge" />
            @if (hiddenFromFriends()) {
              <!-- H-833 FRND-041 (brief H-830 §6.2): after the lock badge; read in the link's description. -->
              <app-hidden-badge />
            }
            <span class="copies">{{ s.ownershipLine }}</span>
          </p>
          @if (hiddenCardsLine(); as hidden) {
            <!-- H-860 SPEC-018 FRND-053 (brief H-830 §5.3): a friend's deck that lists hidden cards; in the description. -->
            <p class="hidden-cards"><app-icon name="visibility_off" /><span>{{ hidden }}</span></p>
          }
          @if (freeHint(); as hint) {
            <!-- OWN-145 / COPY-081 (H-722): muted, under the copies line. -->
            <p class="free-hint">{{ hint }}</p>
          }
          @if (s.completionPercent !== null) {
            <!-- H-465 (2): the % in words, inside the link's description, after the copies line. -->
            <p class="visually-hidden percent-text">{{ percentText() }}</p>
          }
          @if (legalityNote(); as note) {
            <!-- H-931 FRND-053 (b): no verdict is computed from the visible cards. -->
            <p class="legality legality--note"><span>{{ note }}</span></p>
          } @else if (s.legalityShown) {
            <p class="legality" [class]="'legality legality--' + s.legalityVerdict">
              @if (s.legalityVerdict === 'illegal') {
                <app-icon name="block" />
              } @else if (s.legalityVerdict === 'incomplete') {
                <app-icon name="help" />
              }
              <span>{{ s.legalityLabel }}</span>
            </p>
          }
          @for (b of bans(); track b.kind) {
            <p class="ban" [class]="'ban ban--' + b.kind">
              <app-icon [name]="b.kind === 'banned' ? 'block' : 'schedule'" /><span>{{ b.text }}</span>
            </p>
          }
          @if (!friend()) {
            <!-- H-860 FRND-057: a friend's view carries no times. -->
            <p class="updated">Updated {{ updated() }}</p>
          }
        </div>
      </div>
    </a>
  `,
  styles: `
    :host {
      display: block;
      height: 100%;
      container-type: inline-size;
    }
    .deck-tile {
      --lift-edge: 1px; /* H-1898 */
      display: grid;
      grid-template-columns: 6rem minmax(0, 1fr);
      gap: var(--space-4);
      height: 100%;
      box-sizing: border-box;
      padding: var(--space-4);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-lg);
      background: var(--color-surface);
      box-shadow: var(--shadow-rest);
      color: var(--color-text);
      text-decoration: none;
    }
    @media (hover: hover) and (pointer: fine) {
      .deck-tile:hover {
        border-color: var(--color-border-strong);
      }
    }
    /* H-460 (WCAG 2.4.7): the Decks grid li has content-visibility: auto (OWN-084), whose paint
     * containment clips anything outside the li, and this link fills the li. So the ring is drawn
     * inside: offset -2px lays it over the 1px border and the first 1px of padding, following the
     * --radius-lg corners. Its outer edge meets the page and its inner edge the tile surface; teal on
     * bg / surface is 5.05 / 5.47 light and 8.90 / 7.78 dark (Brief H-139), all >= 3:1. */
    .deck-tile:focus-visible {
      outline: 2px solid var(--color-focus);
      outline-offset: -2px;
    }
    .art-col {
      display: flex;
      flex-direction: column;
      gap: var(--space-2);
      align-items: stretch;
    }
    /* Darkened art keeps a visible edge on a dark page (Decks Components §0 token fix). */
    .art--dim ::ng-deep .art {
      outline: 1px solid var(--color-border-strong);
      border-radius: var(--radius-md);
    }
    .mark-box {
      display: grid;
      place-items: center;
      aspect-ratio: var(--card-aspect-ratio);
      border-radius: var(--radius-md);
      background: var(--color-surface-raised);
    }
    .mark {
      width: 60%;
    }
    /* RJ 2026-11-26 (H-392 (c)): as loud as the deck name, not louder: 16px 600 in the name's font. */
    .percent {
      margin: 0;
      font-size: var(--font-size-md);
      font-weight: 600;
      font-variant-numeric: tabular-nums;
      line-height: 1.1;
      text-align: center;
    }
    .body {
      min-width: 0;
    }
    .name {
      margin: 0;
      font-size: var(--font-size-md);
      font-weight: 600;
      line-height: 1.3;
    }
    .name-text {
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
      overflow-wrap: anywhere;
    }
    .tag {
      display: inline-block;
      margin-top: var(--space-1);
      padding: 0 var(--space-1);
      border: 1px solid var(--color-border-strong);
      border-radius: var(--radius-sm);
      font-size: var(--font-size-xs);
      font-weight: 400;
      color: var(--color-text-muted);
    }
    .details p {
      margin: var(--space-1) 0 0;
    }
    .source,
    .pilot,
    .updated {
      font-size: var(--font-size-xs);
      color: var(--color-text-muted);
    }
    .source {
      display: flex;
      align-items: center;
      gap: var(--space-2);
      min-width: 0;
    }
    .source-text {
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .source-dates {
      display: block;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .edited-chip {
      display: inline-flex;
      flex: none;
      align-items: center;
      gap: 2px;
      padding: 0 var(--space-1);
      border: 1px solid var(--color-border-strong);
      border-radius: var(--radius-sm);
      color: var(--color-text);
      font-size: var(--font-size-xs);
      line-height: 1.5;
    }
    .edited-chip app-icon {
      font-size: 12px;
    }
    .ownership {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--space-1) var(--space-2);
      padding-top: var(--space-1);
    }
    .ownership app-lock-badge,
    .ownership app-hidden-badge {
      --lock-badge-font-size: var(--font-size-xs);
      --lock-badge-icon-size: 14px;
      line-height: 1.4;
      white-space: nowrap;
    }
    .hidden-cards {
      display: flex;
      align-items: center;
      gap: var(--space-1);
      margin: 0;
      font-size: var(--font-size-sm);
      color: var(--color-text-muted);
      app-icon {
        flex: none;
        font-size: 14px;
      }
    }
    .free-hint {
      margin: 0;
      font-size: var(--font-size-xs);
      color: var(--color-text-muted);
    }
    .copies {
      min-width: 0;
      font-size: var(--font-size-sm);
      font-variant-numeric: tabular-nums;
      overflow-wrap: anywhere;
    }
    .legality,
    .ban {
      display: flex;
      align-items: center;
      gap: var(--space-1);
      font-size: var(--font-size-sm);
    }
    .legality {
      color: var(--color-text-muted);
    }
    .legality app-icon,
    .ban app-icon {
      flex: none;
      font-size: 14px;
    }
    .legality--illegal app-icon,
    .ban--banned {
      color: var(--color-danger);
    }
    .ban--upcoming {
      color: var(--color-warning);
    }
    /* Not the in-flow .sr-zero comma (global styles): an absolute one makes Chrome read "Europe , Nov 6" (H-1219). */
    .visually-hidden:not(.sr-zero) {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
    @media (max-width: 40rem) {
      .deck-tile {
        grid-template-columns: 4.5rem minmax(0, 1fr);
        gap: var(--space-3);
        padding: var(--space-3);
      }
      /* H-468 (8) / H-478: on phones the copies line is always its own line under the chip / lock badge, so locked
       * and unlocked tiles share one rhythm and "66 of 66 copies locked in" never competes with the badge for width. */
      .copies {
        flex-basis: 100%;
      }
    }
    /* OWN-002, H-1943: narrow compared with its text (rem follows the text size, so no tile at normal text from 320px
       up): the words go under the art, and nothing in them is cut. After the phone rule, or that would win. */
    @container (max-width: 13rem) {
      .deck-tile {
        grid-template-columns: minmax(0, 1fr);
        align-content: start;
      }
      .art-col {
        width: 4.5rem;
      }
      .name-text {
        -webkit-line-clamp: none;
      }
      .source {
        flex-wrap: wrap;
      }
      .source-text {
        overflow-wrap: anywhere;
        white-space: normal;
      }
    }
    @media (forced-colors: active) {
      .deck-tile {
        border: 1px solid CanvasText;
      }
    }
  `,
})
export class DeckTile {
  readonly summary = input.required<DeckTileSummary>();
  /** OWN-145: the muted "<f> free copies" line; null = none. */
  readonly freeHint = input<string | null | undefined>(null);
  /** H-833 FRND-041: the deck is hidden from friends (the owner's mark; independent of the lock). */
  readonly hiddenFromFriends = input(false, { transform: booleanAttribute });
  /** H-860 (brief H-830 §5.3): the link's router commands; null = `/decks/:id`. */
  readonly link = input<readonly unknown[] | null>(null);
  /** H-860 FRND-057: a friend's deck tile has no source and no "Updated" line (the view sends neither). */
  readonly friend = input(false, { transform: booleanAttribute });
  /** H-860 FRND-053: "1 card hidden" / "N cards hidden" on a friend's deck; null = none. */
  readonly hiddenCardsLine = input<string | null>(null);
  /** H-931 FRND-053 (b): "Legality not shown: N cards hidden" replaces the legality line; null = the normal line. */
  readonly legalityNote = input<string | null>(null);
  /** The name's heading level: 2 on Decks (right under the h1, H-1422 finding 6); 3 where a section h2 is above. */
  readonly headingLevel = input<2 | 3>(3);
  /** First screen of the list: load the Legend art eagerly (it may be the LCP image). */
  readonly eager = input(false, { transform: booleanAttribute });

  protected readonly nameId = `deck-tile-name-${++nextId}`;
  protected readonly detailsId = `deck-tile-details-${nextId}`;
  protected readonly art = computed(() => deckArtState(this.summary().completionFill));
  protected readonly bans = computed(() => banFlagLines(this.summary().bans));
  protected readonly updated = computed(() => localDateText(this.summary().updatedAt) ?? this.summary().updatedAt);
  protected readonly percentText = computed(() => {
    const s = this.summary();
    return `${s.completionPercent} percent of copies ${s.lockBadge ? 'locked in' : 'available'}`;
  });
}
