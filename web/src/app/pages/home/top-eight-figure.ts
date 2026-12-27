import { Component, ElementRef, afterNextRender, inject } from '@angular/core';
import { MetaChip } from '../../shared/meta-chip';
import { LEGEND_PICTURES } from './home-cards';
import { HomePictures } from './home-pictures';
import { TopEightPanel } from './top-eight-panel';

/** HOME-024, CAT-080: the caption, its chip and the hidden sentence that stands in for the inert content. */
export const TOP_EIGHT_TEXT = {
  caption: 'Rift Builder / Tournaments',
  chip: 'Real results',
  alt: ". Results of the Riftbound Regional Championship: Europe, Nov 6, 2026 to Nov 8, 2026, as published by Riot Games: 1st Kennen; 2nd, 3rd and 4th Riven; 5th Kai'Sa; 6th Riven; 7th and 8th Kennen.",
} as const;

/**
 * One real Top 8 as a labelled picture: Home's last band (SPEC-017 HOME-024, HOME-040, HOME-041) and Tournaments until
 * events load (SPEC-004 CAT-080; Brief H-2000 §1). One wrapper for both so they can't drift: the frame, the caption, the
 * hidden sentence (outside the inert part) and `app-top-eight-panel` inside an `inert` body. It asks for its pictures
 * once it is near the screen (HOME-080); its page provides `HomePictures`.
 *
 * Use it on a `figure`: `<figure app-top-eight-figure></figure>`. The class names are those of Home's other panels.
 */
@Component({
  // An attribute on a <figure>, so the panel keeps native figure / figcaption semantics (Home's other panels are figures).
  // eslint-disable-next-line @angular-eslint/component-selector
  selector: 'figure[app-top-eight-figure]',
  imports: [TopEightPanel, MetaChip],
  host: { class: 'panel' },
  template: `
    <figcaption class="panel-bar">
      <span class="panel-caption chip-row">{{ text.caption }}<app-meta-chip [text]="text.chip" /></span><span class="visually-hidden sr-zero">{{ text.alt }}</span>
    </figcaption>
    <div class="panel-body" inert>
      <app-top-eight-panel />
    </div>
  `,
  styleUrl: './top-eight-figure.scss',
})
export class TopEightFigure {
  protected readonly text = TOP_EIGHT_TEXT;

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const pictures = inject(HomePictures);
    afterNextRender(() => pictures.loadNear(host, LEGEND_PICTURES));
  }
}
