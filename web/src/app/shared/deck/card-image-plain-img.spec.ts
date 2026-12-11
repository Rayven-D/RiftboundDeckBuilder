import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { TestBed } from '@angular/core/testing';
import { CardArt } from './card-art';

const SRC = join(process.cwd(), 'src');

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
    for (const file of sources(SRC)) {
      readFileSync(file, 'utf8')
        .split(/\r?\n/u)
        .forEach((line: string, i: number) => {
          if (canvasRead.test(line) || imageFetch.test(line)) hits.push(`${file}:${i + 1}: ${line.trim()}`);
        });
    }
    expect(hits).toEqual([]);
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
