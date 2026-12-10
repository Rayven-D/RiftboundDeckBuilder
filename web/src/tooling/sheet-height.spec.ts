// SPEC-005 OWN-163 (H-1300, RJ 2026-12-09 "Same cap, fit content"): one phone sheet height for every dialog. jsdom has
// no layout or media queries, so these check the stylesheet and the dialog configs; the measured tops are in
// e2e/sheet-height.e2e.ts (AC 92).
/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SHEET_HEIGHT, cardDialogConfig } from '../app/shared/card-sheet/card-sheet';

const read = (p: string) => readFileSync(resolve(process.cwd(), 'src', p), 'utf8');
const strip = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
const flat = (s: string) => strip(s).replace(/\s+/g, ' ');
const styles = flat(read('styles.scss'));
const editorSheets = strip(read('app/shared/deck-editor/editor-sheets.ts'));
const decksPage = strip(read('app/pages/decks/decks-page.ts'));
const collectionPage = strip(read('app/pages/collection/collection-page.ts'));

/** The body of the first `selector {` block in the flattened stylesheet (one level of nesting is enough here). */
function block(selector: string): string {
  // A top-level rule: at the start or right after another rule's `}` (not one selector of a list, nor nested).
  let i = -1;
  for (let at = styles.indexOf(`${selector} {`); at >= 0; at = styles.indexOf(`${selector} {`, at + 1)) {
    const before = styles.slice(Math.max(0, at - 2), at);
    if (at === 0 || before === '} ' || before === '; ') {
      i = at;
      break;
    }
  }
  expect(i).toBeGreaterThanOrEqual(0);
  let depth = 0;
  for (let j = styles.indexOf('{', i); j < styles.length; j++) {
    if (styles[j] === '{') depth++;
    if (styles[j] === '}' && --depth === 0) return styles.slice(i, j + 1);
  }
  throw new Error(`unclosed ${selector}`);
}

describe('SPEC-005 OWN-163 one phone sheet height (H-1300)', () => {
  it('OWN-163 (c): one token, calc(100dvh - env(safe-area-inset-top) - var(--space-3)), in :root', () => {
    expect(block(':root')).toContain('--sheet-height: calc(100dvh - env(safe-area-inset-top) - var(--space-3));');
    expect(SHEET_HEIGHT).toBe('var(--sheet-height)');
  });

  it('OWN-163 (a) / AC 92: the card sheets are --sheet-height tall and anchored to the bottom', () => {
    const c = cardDialogConfig(true, { width: '1px', maxHeight: '1px' });
    expect([c.height, c.maxHeight]).toEqual([SHEET_HEIGHT, SHEET_HEIGHT]);
    expect(c.position).toEqual({ bottom: '0' });
  });

  it('OWN-163 (a) / AC 92: Add cards (EditorSearchSheet) takes the card sheet height, no 100svh', () => {
    const from = editorSheets.indexOf('export function openEditorSearchSheet');
    const open = editorSheets.slice(from, editorSheets.indexOf('export interface', from));
    expect(open).toContain('cardDialogConfig(true,');
    expect(open).not.toMatch(/height:\s*'/);
    expect(open).not.toContain('svh');
  });

  it('OWN-163 (a), OWN-105 (a) / AC 92: Decks Filters is --sheet-height tall, no 100svh', () => {
    const open = decksPage.slice(decksPage.indexOf('protected openFilters'), decksPage.indexOf('protected onDocumentKey'));
    expect(open).toContain('height: SHEET_HEIGHT');
    expect(open).toContain('maxHeight: SHEET_HEIGHT');
    expect(decksPage).not.toContain('100svh');
  });

  it('OWN-163 (a, f), OWN-153 (f), DECK-103, COLL-094 (k) / AC 92: both import dialogs are --sheet-height tall sheets, not edge to edge', () => {
    const imp = block('.import-deck-panel');
    expect(imp).toContain('height: var(--sheet-height);');
    expect(imp).toContain('max-height: var(--sheet-height) !important;');
    expect(imp).not.toContain('svh');
    expect(imp).not.toContain('--mat-dialog-container-shape: 0');
  });

  it('OWN-163 (a), COLL-114 / AC 92: New folder opens with the tall sheet panel, --sheet-height tall on phones', () => {
    const open = collectionPage.slice(collectionPage.indexOf('protected openNewFolder'));
    expect(open.slice(0, open.indexOf('afterClosed'))).toContain("autoFocus: 'input', panelClass: TALL_SHEET_PANEL");
    const tall = block('.tall-sheet-panel');
    expect(tall).toContain('@media (max-width: 40rem) { height: var(--sheet-height);');
  });

  it('OWN-163 (b), (e): a plain dialog sheet fits its content, capped by the same token minus the keyboard inset', () => {
    const plain = block('.dialog-sheet-panel');
    expect(plain).toContain('max-height: calc(var(--sheet-height) - var(--kb-inset, 0px)) !important;');
    const own = plain.slice(0, plain.indexOf('{', plain.indexOf('{') + 1)); // its own declarations, not nested rules
    expect(own).not.toMatch(/(^|[ ;{])height:/);
  });

  it('OWN-163 (b), (d): the place sheet is height auto, capped at the shared height (it was 85dvh)', () => {
    const open = collectionPage.slice(collectionPage.indexOf('protected openPlaceSheet'), collectionPage.indexOf('private unavailable'));
    expect(open).toContain("height: 'auto'");
    expect(open).toContain('maxHeight: SHEET_HEIGHT');
    expect(open).not.toContain('85dvh');
  });

  it('OWN-163 (a) / AC 92 notch: every tall sheet height includes the top safe-area inset through the one token', () => {
    // A 47 px inset moves every tall top to 47 + 12 px together, because every tall sheet reads the same value.
    expect(block(':root')).toContain('env(safe-area-inset-top)');
    for (const src of [editorSheets, decksPage, collectionPage]) expect(src).not.toMatch(/100svh['"; ]/);
  });
});
