/// <reference types="node" />
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { TestBed } from '@angular/core/testing';
import { CardArt } from './card-art';

const SRC = join(process.cwd(), 'src');
const SCAN_DIR = /[\\/]app[\\/]shared[\\/]scan[\\/]/u;

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) return sources(p);
    return /\.(ts|html)$/u.test(name) && !/\.spec\.ts$/u.test(name) ? [p] : [];
  });
}

describe('CARD-072 card images load only as plain <img> / CSS background', () => {
  it('CARD-072: no canvas read, image bitmap, or fetch()/HttpClient of an image address in web/src', () => {
    const canvasRead = /getImageData|toDataURL|toBlob\(|drawImage|createImageBitmap/u;
    const imageFetch = /(\bfetch\(|\.get\()[^\n;]*(rgpub|\.png|\.jpe?g|\.webp|fullUrl|thumbnailUrl|illustrationUrl|imageUrl|art\.)/u;
    const hits: string[] = [];
    // SPEC-020 SCAN-080 (H-1229, ADR-0014): the scan reads the camera's own frames on a canvas; that is not a card
    // image (checked in the next test), so shared/scan/ is outside this search.
    for (const file of sources(SRC).filter((f) => !SCAN_DIR.test(f))) {
      readFileSync(file, 'utf8')
        .split(/\r?\n/u)
        .forEach((line: string, i: number) => {
          if (canvasRead.test(line) || imageFetch.test(line)) hits.push(`${file}:${i + 1}: ${line.trim()}`);
        });
    }
    expect(hits).toEqual([]);
  });

  it('CARD-072 / SCAN-080 / SCAN-082: the scan draws only the live video on its canvases, never a card image or an <img>', () => {
    const files = sources(SRC).filter((f) => SCAN_DIR.test(f));
    expect(files.length).toBeGreaterThan(0);
    const draws: string[] = [];
    for (const file of files) {
      for (const line of readFileSync(file, 'utf8').split(/\r?\n/u)) {
        if (/drawImage\(|createImageBitmap|toDataURL|toBlob\(/u.test(line)) draws.push(line.trim());
        expect(line).not.toMatch(/(\bfetch\(|\.get\()[^\n;]*(rgpub|\.png|\.jpe?g|\.webp|fullUrl|thumbnailUrl|imageUrl)/u);
      }
    }
    // preprocess() and lookAt() in scan-loop.ts, both handed the <video> (host.video), or the copy cutOut() made of it
    // (H-1600: cutOut copies only an HTMLVideoElement).
    expect(draws).toEqual([
      'if (cut) ctx.drawImage(cut.image, r.x - cut.x, r.y - cut.y, r.w, r.h, -dw / 2, -dh / 2, dw, dh);',
      'else ctx.drawImage(source, r.x, r.y, r.w, r.h, -dw / 2, -dh / 2, dw, dh);',
      "if (typeof createImageBitmap !== 'function' || typeof HTMLVideoElement === 'undefined' || !(source instanceof HTMLVideoElement)) return null;",
      'return { image: await createImageBitmap(source, x, y, w, h), x, y };',
      'if (copy) ctx.drawImage(copy.image, x - copy.x, y - copy.y, w / k, h / k, 0, 0, w, h);',
      'else ctx.drawImage(source, x, y, w / k, h / k, 0, 0, w, h);',
      // H-1730: encode() in scan-reader.ts, the read's own canvas (the preprocessed video crop) as the reader's PNG bytes.
      'canvas.toBlob((blob) => {',
    ]);
  });

  it('CARD-072: card art renders the map.rgpub.io address as a plain <img src>', () => {
    const url = 'https://map.rgpub.io/public/riftbound/1.5.21/media/en/ogn281298card_image_mockup.png';
    const fixture = TestBed.createComponent(CardArt);
    fixture.componentRef.setInput('state', 'full');
    fixture.componentRef.setInput('fill', 1);
    fixture.componentRef.setInput('name', 'Rally Banner');
    fixture.componentRef.setInput('imageUrl', url);
    fixture.detectChanges();
    const img = (fixture.nativeElement as HTMLElement).querySelector('img')!;
    expect(img.getAttribute('src')).toBe(url);
    expect(img.getAttribute('alt')).toBe('Rally Banner');
  });
});
