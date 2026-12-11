import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Icon } from './icon';

/**
 * H-788 (R-05, Brief H-786 §2.2): the one back link of the page-header pattern, above the title row on Deck detail, the
 * deck editor and Version history. Accent text, an arrow and the **destination's name** ("Decks", a deck's name), one
 * line with an ellipsis, a 44 px hit area; its accessible name is "Back to <destination>". Styles: `.back-link` in
 * styles.scss.
 */
@Component({
  selector: 'app-back-link',
  imports: [RouterLink, Icon],
  host: { style: 'display: flex; min-width: 0' },
  template: `
    <a class="back-link" [routerLink]="to()" [attr.aria-label]="'Back to ' + label()" [attr.title]="label()"
      ><app-icon name="arrow_back" /><span class="back-link-text">{{ label() }}</span></a
    >
  `,
})
export class BackLink {
  /** Router commands of the destination. */
  readonly to = input.required<string | readonly unknown[]>();
  /** The destination's name, shown as the link text. */
  readonly label = input.required<string>();
}
