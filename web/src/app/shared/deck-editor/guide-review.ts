import { Component, computed, input } from '@angular/core';
import { displayName, domainDisplayName } from '../../core/cards/display-names';
import { zoneEntries, type DeckZone } from '../../core/decks';
import { CountBadge } from '../collection/count-badge';
import { CardArt } from '../deck/card-art';
import { ZONE_LABEL } from '../deck-detail/detail-view';
import { Icon } from '../icon';
import { MetaChip } from '../meta-chip';
import { DomainSwatch } from '../search/domain-swatch';
import { LIMITS } from '../storage/records';
import { entryOf, zoneCount } from './editor-draft';
import { addBlock, mainCount, missingInDeck, runesOf, zoneCountText } from './guided-deck';
import type { GuideActions } from './guide-actions';
import type { GuideHost } from './guide-host';

/**
 * `app-guide-review` (SPEC-006 DECK-162 (c), DECK-164; Brief H-1829 A7): the last step: the rule check with Save, what
 * is wrong, the name, and the whole deck in small pictures, where the runes can still be changed.
 */
@Component({
  selector: 'app-guide-review',
  imports: [CardArt, CountBadge, DomainSwatch, Icon, MetaChip],
  template: `
    @let h = host();
    <section class="check" aria-label="Rule check">
      @if (h.legality(); as l) {
        <p class="verdict" [class]="'verdict verdict--' + l.verdict">
          <app-icon [name]="l.verdict === 'legal' ? 'check_circle' : l.verdict === 'illegal' ? 'block' : 'help'" />
          <span role="status" aria-live="polite">{{ l.label }}</span>
          @if (l.problems.length > 0) {
            <app-meta-chip [text]="l.problems.length + (l.problems.length === 1 ? ' problem' : ' problems')" [lead]="false" />
          }
        </p>
      }
      @if (missing(); as m) {
        <p class="missing">{{ m }}</p>
      }
      @if (h.legality(); as l) {
        @if (l.problems.length > 0 || l.notChecked.length > 0) {
          <ul class="problems">
            @for (p of l.problems; track $index) {
              <li>{{ p.text }}</li>
            }
            @for (n of l.notChecked; track n) {
              <li class="muted">{{ n }}</li>
            }
          </ul>
        }
      }
      <button type="button" class="button save" [attr.aria-disabled]="h.saving() ? 'true' : null" [attr.aria-busy]="h.saving() ? 'true' : null" (click)="h.save()">Save</button>
    </section>

    @if (h.isNew()) {
      <div class="field">
        <label for="guide-deck-name">Deck name</label>
        <input #nameField id="guide-deck-name" type="text" autocomplete="off" [attr.maxlength]="maxName" [value]="h.name()" (change)="rename(nameField)" />
      </div>
    }

    <div class="leads">
      @for (z of leads(); track z.zone) {
        <section class="zone" [attr.data-part]="z.zone">
          <h3>{{ z.label }}</h3>
          @for (c of z.cards; track c.cardKey) {
            <app-card-art class="pic" [name]="c.name" state="full" [fill]="1" [imageUrl]="c.imageUrl" [landscape]="false" [alt]="c.name" />
          }
        </section>
      }
      <section class="zone" data-part="runes">
        <h3>{{ label.runes }} <span class="count">{{ runeCount() }}</span></h3>
        @for (r of runes(); track r.cardKey) {
          <div class="rune" [attr.data-rune]="r.cardKey">
            <app-domain-swatch [domain]="r.domain" />
            <span class="rune-name"><b>{{ r.qty }}</b> {{ r.domain }}</span>
            @if (r.block; as b) {
              <span hidden [id]="'rune-reason-' + $index">{{ b.text }}</span>
            }
            <button type="button" class="round" [attr.aria-label]="r.label" [attr.aria-disabled]="r.block ? 'true' : null" [attr.aria-describedby]="r.block ? 'rune-reason-' + $index : null" (click)="actions().inc('runes', r.cardKey)"><app-icon name="add" /></button>
          </div>
        }
      </section>
    </div>

    @for (z of zones(); track z.zone) {
      <section class="zone" [attr.data-part]="z.zone">
        <h3>{{ z.label }} <span class="count">{{ z.count }}</span></h3>
        @if (z.cards.length > 0) {
          <ul class="pics" [class.pics--wide]="z.zone === 'battlefields'" role="list" [attr.aria-label]="z.label">
            @for (c of z.cards; track c.cardKey) {
              <li class="pic">
                <app-card-art [name]="c.name" state="full" [fill]="1" [imageUrl]="c.imageUrl" [landscape]="z.zone === 'battlefields'" [alt]="c.name" />
                @if (z.zone !== 'battlefields') {
                  <app-count-badge [count]="c.qty" [from]="1" [announce]="true" />
                }
              </li>
            }
          </ul>
        }
      </section>
    }
  `,
  styleUrl: './guide-review.scss',
})
export class GuideReview {
  readonly host = input.required<GuideHost>();
  readonly actions = input.required<GuideActions>();
  protected readonly label = ZONE_LABEL;
  protected readonly maxName = LIMITS.maxDeckName;

  private cards(zone: DeckZone) {
    const cat = this.host().catalog();
    return zoneEntries(this.host().draft(), zone).map((e) => {
      const card = cat?.cards[e.cardKey];
      return { cardKey: e.cardKey, qty: e.qty, name: card ? displayName(card) : e.name, imageUrl: card ? (cat?.printings[card.defaultPrintingId]?.art.thumbnailUrl ?? null) : null };
    });
  }

  protected readonly leads = computed(() => (['legend', 'champion'] as const).map((zone) => ({ zone, label: ZONE_LABEL[zone], cards: this.cards(zone) })));

  protected readonly zones = computed(() => {
    const d = this.host().draft();
    const r = this.host().rules()?.rules;
    const of = { main: r?.mainDeckSize, battlefields: r?.battlefieldCount, sideboard: r?.sideboardMax };
    return (['main', 'battlefields', 'sideboard'] as const).map((zone) => ({
      zone,
      label: ZONE_LABEL[zone],
      count: zoneCountText(zone, zone === 'main' ? mainCount(d) : zoneCount(d, zone), of[zone] ?? 0),
      cards: this.cards(zone),
    }));
  });

  protected readonly runeCount = computed(() => `${zoneCount(this.host().draft(), 'runes')} of ${this.host().rules()?.rules.runeDeckSize ?? 0}`);

  protected readonly runes = computed(() => {
    const g = this.host().rules();
    const d = this.host().draft();
    if (!g) return [];
    const all = runesOf(g, d.legend?.cardKey ?? null);
    const full = zoneCount(d, 'runes') >= g.rules.runeDeckSize;
    return all.map((c) => {
      const other = full ? all.find((o) => o.cardKey !== c.cardKey && entryOf(d, 'runes', o.cardKey)) : undefined;
      return {
        cardKey: c.cardKey,
        domain: domainDisplayName(c.domains?.[0] ?? ''),
        qty: entryOf(d, 'runes', c.cardKey)?.qty ?? 0,
        block: addBlock(g, d, c.cardKey, 'runes'),
        label: `Add one ${c.name}${other ? `, remove one ${other.name}` : ''}`,
      };
    });
  });

  protected readonly missing = computed(() => {
    const own = this.host().ownership();
    const n = own ? missingInDeck(this.host().draft(), (k) => own.free(k)) : 0;
    return n > 0 ? `${n} ${n === 1 ? 'copy' : 'copies'} missing` : null;
  });

  protected rename(field: HTMLInputElement): void {
    this.host().rename(field.value);
    field.value = this.host().name(); // an emptied field shows the Legend's name again
  }
}
