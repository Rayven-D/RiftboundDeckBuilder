/// <reference types="node" />
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

/**
 * H-1219 (SPEC-005 OWN-170 (c), Brief No Middle Dot): Chrome reads a plain `.visually-hidden` separator (absolutely
 * positioned) with a space before it, wherever it sits: "Main binder , 3 copies". A hidden text that starts with a comma
 * or other punctuation must be the in-flow form instead: `.sr-zero` (zero size), `.sr-comma` (transparent) or the meta
 * chip's `.lead`, placed right after the text it follows. jsdom can't compute Chrome's names, so this guards the markup;
 * the Chrome sweep is `e2e/no-space-comma-h1219.e2e.ts`.
 */
const APP = resolve(process.cwd(), 'src/app');
const IN_FLOW = /\b(sr-zero|sr-comma|lead)\b/;
const PUNCT = /^[,;:.!?)\]]/;

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) return sources(p);
    return /\.(ts|html)$/.test(name) && !name.endsWith('.spec.ts') ? [p] : [];
  });
}

/** The first text inside the element, with a string-literal binding (`{{ ', ' }}`) read as its text. */
function leadingText(after: string): string {
  const s = after.replace(/^\s+/, '');
  const literal = /^\{\{\s*(['"])(.*?)\1\s*\}\}/.exec(s);
  return literal ? literal[2] : s;
}

/** Every `visually-hidden` element (static class) whose hidden text starts with punctuation and is not in flow. */
function absoluteSeparators(file: string, source: string): string[] {
  const hits: string[] = [];
  const tag = /<([a-z][\w-]*)\b[^>]*?\bclass="([^"]*\bvisually-hidden\b[^"]*)"[^>]*>/g;
  for (let m = tag.exec(source); m; m = tag.exec(source)) {
    if (IN_FLOW.test(m[2])) continue;
    const text = leadingText(source.slice(m.index + m[0].length));
    if (PUNCT.test(text)) {
      const line = source.slice(0, m.index).split('\n').length;
      hits.push(`${file}:${line}: ${m[0]}${text.slice(0, 30).split('\n')[0]}`);
    }
  }
  return hits;
}

describe('hidden separators (H-1219)', () => {
  it('SPEC-005 OWN-170 (c): hidden separators use the in-flow form', () => {
    const files = sources(APP);
    expect(files.length).toBeGreaterThan(100);
    const hits = files.flatMap((f) => absoluteSeparators(relative(APP, f).replace(/\\/g, '/'), readFileSync(f, 'utf8')));
    expect(hits).toEqual([]);
  });

  it('SPEC-005 OWN-170 (c): the guard catches the absolute shape, also on the next line and as a literal binding', () => {
    expect(absoluteSeparators('a.html', '<span class="visually-hidden">, </span>')).toHaveLength(1);
    expect(absoluteSeparators('a.html', '<span class="x visually-hidden"\n  >\n  : {{ v }}</span>')).toHaveLength(1);
    expect(absoluteSeparators('a.html', `<span class="visually-hidden">{{ ', ' }}</span>`)).toHaveLength(1);
    expect(absoluteSeparators('a.html', '<span class="visually-hidden sr-zero">, </span>')).toEqual([]);
    expect(absoluteSeparators('a.html', `<span class="visually-hidden sr-comma">{{ ', ' }}</span>`)).toEqual([]);
    expect(absoluteSeparators('a.html', '<span class="visually-hidden">Loading</span>')).toEqual([]);
    expect(absoluteSeparators('a.html', '<span class="visually-hidden"> (opens in a new tab)</span>')).toEqual([]);
  });
});
