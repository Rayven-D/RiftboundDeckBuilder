import { Component, ElementRef, Injector, afterNextRender, inject, input } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { formatReleaseDate } from '../../shared/changelog/changelog';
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
            <!-- H-1420 Home finding 6: a linked heading takes focus (tabindex -1), so the reading starts there. -->
            @if (headingId(block); as id) {
              <h2 [id]="id" tabindex="-1"><app-notice-inlines [parts]="block.inlines" /></h2>
            } @else {
              <h2><app-notice-inlines [parts]="block.inlines" /></h2>
            }
          }
          @case ('p') {
            <!-- The two paragraphs under the heading are "Effective" and "Last updated", stacked (SYNC-104 b, H-1215). -->
            @if ($index === 1 || $index === 2) {
              <!-- H-1420 Home finding 5: the dates read as on What's new ("Effective November 25, 2026"). -->
              <p class="dates" [class.dates-last]="$index === 2"><app-notice-inlines [parts]="readableDates(block.inlines)" /></p>
            } @else {
              <p><app-notice-inlines [parts]="block.inlines" /></p>
            }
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
    h2:focus {
      outline: none; /* focused by script only (a link target, not a control) */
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
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);

  constructor() {
    // H-1420 Home finding 6: following /privacy#who-we-are (the footer link, also from /privacy itself) moves focus to
    // the heading, not only the scroll (the router's anchor scrolling does that), so keyboard and screen-reader users
    // start there.
    inject(ActivatedRoute)
      .fragment.pipe(takeUntilDestroyed())
      .subscribe((fragment) => {
        if (!fragment) return;
        afterNextRender(() => this.focusHeading(fragment), { injector: this.injector });
      });
  }

  private focusHeading(id: string): void {
    const target = this.host.nativeElement.querySelector<HTMLElement>(`h2[id="${CSS.escape(id)}"]`);
    target?.focus({ preventScroll: true });
  }

  /** H-1420 Home finding 5: an ISO date (2026-11-25) in a date line reads "November 25, 2026"; other text is kept. */
  protected readableDates(parts: readonly NoticeInline[]): NoticeInline[] {
    return parts.map((p) =>
      p.kind === 'text' ? { ...p, text: p.text.replace(/\b(\d{4}-\d{2}-\d{2})\b/g, (iso) => formatReleaseDate(iso)) } : p,
    );
  }

  /** SYNC-104 (e) / AC 118: the "Who we are" heading is the target of the footer link. */
  protected headingId(block: { inlines: readonly NoticeInline[] }): string | null {
    return block.inlines.map((p) => p.text).join('') === 'Who we are' ? 'who-we-are' : null;
  }
}
