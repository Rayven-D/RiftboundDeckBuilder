// H-1745, measuring copy only: the loop also writes down how sharp each look was. Nothing it decides changes.
import { readFileSync, writeFileSync } from 'node:fs';
const f = 'src/app/shared/scan/scan-loop.ts';
const s = readFileSync(f, 'utf8');
const line = 'const seen = lookAt(video, box, band, this.lookCanvas, cut);';
if (s.split(line).length !== 2) throw new Error('the line to measure at is not there once');
writeFileSync(f, s.replace(line, `${line}
    {
      const m = ((window as unknown as { __sharp?: { t: number; pref: string; sharp: number; all?: Record<string, number> }[] }).__sharp ??= []);
      const e: (typeof m)[number] = { t: performance.now(), pref, sharp: seen?.sharp ?? -1 };
      if (m.length % 10 === 0)
        e.all = Object.fromEntries((Object.keys(ORIENTATIONS) as Orientation[]).map((o) => [o, lookAt(video, box, cropRect(g, stripFraction(o, 'code'), vw, vh), document.createElement('canvas'))?.sharp ?? -1]));
      m.push(e);
    }`));
