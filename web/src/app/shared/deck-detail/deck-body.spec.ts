/**
 * `app-deck-body` away from the owner's page (SPEC-005 OWN-110, OWN-111, OWN-113; Brief H-1883 §4.1): what the host page
 * gives and gets. The body's behaviour on the page itself is covered by pages/deck-detail/deck-detail.spec.ts.
 */
import { BreakpointObserver } from '@angular/cdk/layout';
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { DEVICE_STORAGE, DeckBody } from './deck-body';
import { detailDeck, detailView } from './detail-fixtures';

@Component({
  imports: [DeckBody],
  template: `
    <ng-template #card let-c><p class="test-card">{{ c.name }}</p></ng-template>
    <ng-template #missing><p class="test-missing">Missing list</p></ng-template>
    <app-deck-body
      [view]="view"
      deckHref="/friends/u1/decks/d1"
      [cardPanel]="card"
      [missingPanel]="missing"
      (cardOpened)="opened.push($event)"
      (announce)="status.set($event)"
    >
      <p class="test-foot">Foot</p>
    </app-deck-body>
  `,
})
class Host {
  readonly view = detailView(detailDeck());
  readonly opened: string[] = [];
  readonly status = signal('');
}

async function setup(desktop: boolean) {
  TestBed.configureTestingModule({
    providers: [
      { provide: BreakpointObserver, useValue: { observe: () => of({ matches: desktop, breakpoints: {} }) } },
      { provide: DEVICE_STORAGE, useValue: null },
    ],
  });
  const f = TestBed.createComponent(Host);
  await f.whenStable();
  const el = f.nativeElement as HTMLElement;
  const q = (sel: string) => el.querySelector<HTMLElement>(sel);
  return { f, el, q };
}

describe('app-deck-body (H-1886)', () => {
  it("OWN-110: the section links use the page's own address, and projected content is under the last section", async () => {
    const { el, q } = await setup(true);
    expect(q('.section-nav a[data-zone="main"]')!.getAttribute('href')).toBe('/friends/u1/decks/d1#zone-main');
    expect(q('.sections')!.lastElementChild).toBe(q('.test-foot'));
    expect(el.querySelectorAll('.sections > section.zone')).toHaveLength(6);
  });

  it("OWN-111: from 64rem the tabs hold the page's templates, the first card first; a press shows that card and announces it", async () => {
    const { f, el, q } = await setup(true);
    expect(q('.tabpanel .test-card')!.textContent).toBe('Kennen, Heart of the Tempest');
    q('#deck-tab-missing')!.click();
    await f.whenStable();
    expect(q('.tabpanel .test-missing')).not.toBeNull();
    expect(q('.tabpanel .test-card')).toBeNull();
    el.querySelectorAll<HTMLElement>('#section-main [data-card]')[0].click();
    await f.whenStable();
    expect(q('.tabpanel .test-card')!.textContent).toBe('Lightning Rush');
    expect(f.componentInstance.status()).toBe('Showing Lightning Rush');
    expect(f.componentInstance.opened).toEqual([]);
  });

  it('OWN-113: below 64rem there is no panel and a press only asks the page to open the card', async () => {
    const { f, q } = await setup(false);
    expect(q('.panel')).toBeNull();
    const tile = q('#section-main [data-card]')!;
    tile.click();
    await f.whenStable();
    expect(f.componentInstance.opened).toEqual([tile.getAttribute('data-card')]);
    expect(f.componentInstance.status()).toBe('');
  });
});
