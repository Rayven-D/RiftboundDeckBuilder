import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FriendTileFace, type FriendTilePicture } from './friend-tile-face';

@Component({
  selector: 'app-face-host',
  imports: [FriendTileFace],
  template: `<app-friend-tile-face [pictures]="pictures" initial="P" [counts]="['2 decks', '306 copies']"><span class="name">PoroPal</span><div class="actions">Trade</div></app-friend-tile-face>`,
})
class Host {
  pictures: FriendTilePicture[] = [];
}

describe('app-friend-tile-face (H-2000)', () => {
  it('shows the pictures or the initial, then name, counts and what the host adds, from plain data', async () => {
    for (const pictures of [[], [{ printingId: 'RAD-149/167', name: 'Riven, The Exile', imageUrl: null, turned: false }]]) {
      const fixture = TestBed.createComponent(Host);
      fixture.componentInstance.pictures = pictures;
      await fixture.whenStable();
      const el = fixture.nativeElement as HTMLElement;
      expect(el.querySelectorAll('.pictures app-card-thumb')).toHaveLength(pictures.length);
      expect(el.querySelector('.letter')?.textContent ?? null).toBe(pictures.length ? null : 'P');
      expect([...el.querySelector('.body')!.children].map((e) => e.className)).toEqual(['name', 'counts fact-row', 'actions']);
      expect(el.querySelector('.counts')!.textContent!.trim()).toBe('2 decks, 306 copies');
      expect(el.querySelector('.counts')!.hasAttribute('id')).toBe(false);
    }
  });
});
