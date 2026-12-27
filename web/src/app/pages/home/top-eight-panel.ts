import { Component, inject } from '@angular/core';
import { CardArt } from '../../shared/deck/card-art';
import { KAISA, KENNEN, RIVEN, type HomeCard } from './home-cards';
import { HomePictures } from './home-pictures';

interface Placing {
  readonly placing: string;
  /** The Legend's name up to the first comma. */
  readonly legend: string;
  readonly imageUrl: string;
}

const placing = (at: string, card: HomeCard): Placing => ({ placing: at, legend: card.name.split(',')[0], imageUrl: card.imageUrl });

/**
 * The Top 8 of one real event (SPEC-004 CAT-080, SPEC-017 HOME-024; [[Tournament Results]], as of 2026-11-24): Riot's
 * placings and the Legends' pictures, no player names, no counts and no rates (ADR-0003). Always open. Narrow panels
 * show two rows of four, wide ones all eight across: the body is inert, so nothing may need scrolling.
 */
@Component({
  selector: 'app-top-eight-panel',
  imports: [CardArt],
  template: `
    <p class="event">
      <span class="event-name">Riftbound Regional Championship: Europe</span>
      <span class="event-when">Nov 6, 2026 to Nov 8, 2026</span>
    </p>
    <ol class="top8">
      @for (p of top8; track p.placing) {
        <li class="entry">
          <span class="art-wrap">
            <app-card-art [name]="p.legend" state="full" [fill]="1" [imageUrl]="pictures.url(p.imageUrl)" decorative eager />
            <span class="placing">{{ p.placing }}</span>
          </span>
          <span class="legend">{{ p.legend }}</span>
        </li>
      }
    </ol>
    <p class="source">Source: Riot Games, Best Ofs for the European Championship, Nov 11, 2026. Played before the Nov 23, 2026 bans.</p>
  `,
  styleUrl: './top-eight-panel.scss',
})
export class TopEightPanel {
  protected readonly pictures = inject(HomePictures);
  protected readonly top8: readonly Placing[] = [
    placing('1st', KENNEN),
    placing('2nd', RIVEN),
    placing('3rd', RIVEN),
    placing('4th', RIVEN),
    placing('5th', KAISA),
    placing('6th', RIVEN),
    placing('7th', KENNEN),
    placing('8th', KENNEN),
  ];
}
