import { Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PRIVACY_NOTICE_TEXT } from '../../core/privacy/privacy-notice-text';
import { type NoticeInline, parseNoticeMarkdown } from '../../shared/privacy/notice-markdown';

/** One run of notice text (inline parts), bound as text. Links starting with `/` stay in the app (same tab). */
@Component({
  selector: 'app-notice-inlines',
  imports: [RouterLink],
  template: `
    @for (part of parts(); track $index) {
      @switch (part.kind) {
        @case ('strong') {
          <strong>{{ part.text }}</strong>
        }
        @case ('em') {
          <em>{{ part.text }}</em>
        }
        @case ('code') {
          <code>{{ part.text }}</code>
        }
        @case ('link') {
          @if (internalHref(part); as path) {
            <a [routerLink]="path">{{ part.text }}</a>
          } @else {
            <a [href]="href(part)">{{ part.text }}</a>
          }
        }
        @default {
          <!-- No whitespace around the text: a part that starts with "," or "." follows a strong or link directly
               (it read "Account Information , then", H-1219). -->
          <ng-container>{{ part.text }}</ng-container>
        }
      }
    }
  `,
})
export class NoticeInlines {
  readonly parts = input.required<readonly NoticeInline[]>();
  protected internalHref(part: NoticeInline): string | null {
    return part.kind === 'link' && part.href.startsWith('/') ? part.href : null;
  }
  protected href(part: NoticeInline): string {
    return part.kind === 'link' ? part.href : '';
  }
}

/**
 * SPEC-010 SYNC-104 (H-180): the privacy notice at `/privacy`. Public and never gated (SYNC-009): it injects nothing
 * from sync, so it loads no Firebase, makes no request and reads or writes no storage (SYNC-104 a, h). The text is
 * `core/privacy/privacy-notice.md`, bundled at build time; one `<h1>` (from the file's `#` line), plain headings and
 * paragraphs, bound as text, never as HTML.
 */
@Component({
  selector: 'app-privacy-page',
  imports: [NoticeInlines],
  template: `
    <article class="notice">
      @for (block of blocks; track $index) {
        @switch (block.kind) {
          @case ('h1') {
            <h1><app-notice-inlines [parts]="block.inlines" /></h1>
          }
          @case ('h2') {
            <h2 [attr.id]="headingId(block)"><app-notice-inlines [parts]="block.inlines" /></h2>
          }
          @case ('p') {
            <!-- The two paragraphs under the heading are "Effective" and "Last updated", stacked (SYNC-104 b, H-1215). -->
            <p [class.dates]="$index === 1 || $index === 2" [class.dates-last]="$index === 2"><app-notice-inlines [parts]="block.inlines" /></p>
          }
          @case ('ul') {
            <ul>
              @for (item of block.items; track $index) {
                <li><app-notice-inlines [parts]="item" /></li>
              }
            </ul>
          }
        }
      }
    </article>
  `,
  styles: `
    /* H-788 (R-01): a reading page: the text column is --reading-max-width (44rem), left-aligned to the content edge. */
    :host {
      display: block;
      max-width: var(--reading-max-width);
    }
    .notice {
      overflow-wrap: anywhere;
    }
    /* H-788 (R-05): the page h1 box as on every page (44 px tall, so its top matches). */
    h1 {
      display: flex;
      align-items: center;
      min-height: 44px;
      margin: 0 0 var(--space-1);
    }
    .dates {
      margin: 0 0 var(--space-1);
      font-size: var(--font-size-sm);
      color: var(--color-text-muted);
    }
    .dates-last {
      margin-bottom: var(--space-5);
    }
    h2 {
      margin: var(--space-6) 0 var(--space-2);
      font-size: var(--font-size-lg);
      line-height: 1.25;
    }
    p {
      margin: 0 0 var(--space-3);
    }
    ul {
      margin: 0 0 var(--space-3);
      padding-left: 1.25rem;
      list-style-type: disc;
    }
    li + li {
      margin-top: var(--space-1);
    }
  `,
})
export class PrivacyPage {
  protected readonly blocks = parseNoticeMarkdown(inject(PRIVACY_NOTICE_TEXT));

  /** SYNC-104 (e) / AC 118: the "Who we are" heading is the target of the footer link. */
  protected headingId(block: { inlines: readonly NoticeInline[] }): string | null {
    return block.inlines.map((p) => p.text).join('') === 'Who we are' ? 'who-we-are' : null;
  }
}
