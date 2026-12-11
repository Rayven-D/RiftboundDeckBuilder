// H-1102 spike: build public/printings.json from data/cards.json (the riftbound-content-v1 snapshot).
// Run from the repo root: node spikes/card-scan/build-data.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const src = resolve(here, '../../data/cards.json');
const out = resolve(here, 'public/printings.json');

const data = JSON.parse(readFileSync(src, 'utf8'));
const cardsByKey = new Map(data.cards.map((c) => [c.cardKey, c]));

// Every image URL shares one versioned prefix; store it once to keep the file small.
const urls = data.printings.map((p) => p.art.fullUrl);
const base = urls[0].slice(0, urls[0].indexOf('media/'));
if (!urls.every((u) => u.startsWith(base))) throw new Error('image URLs do not share one prefix');

const printings = data.printings.map((p) => {
  const card = cardsByKey.get(p.cardKey);
  if (!card) throw new Error(`no card for ${p.publicCode}`);
  return {
    code: p.publicCode, // e.g. OGN-030a/298, OGN-299*/298, RAD-R01
    name: card.name, // e.g. "Jinx, Demolitionist"
    riotName: card.riotName, // e.g. "Jinx" (the big printed name)
    subtitle: card.subtitle, // e.g. "Demolitionist"
    type: card.type,
    variant: p.variant.kind,
    landscape: p.orientation === 'landscape',
    img: p.art.fullUrl.slice(base.length),
  };
});

writeFileSync(
  out,
  JSON.stringify({ source: data.source, catalogVersion: data.catalogVersion, fetchedAt: data.fetchedAt, imageBase: base, printings }) + '\n',
);
console.log(`wrote ${printings.length} printings to ${out}`);
