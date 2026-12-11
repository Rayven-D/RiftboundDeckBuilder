// H-1102 spike: quick check of the snap logic on sample OCR strings.
// Run from the repo root: node spikes/card-scan/test-snap.mjs
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildIndex, snapCode, nameScore } from './public/js/snap.js';

const here = dirname(fileURLToPath(import.meta.url));
const { printings } = JSON.parse(readFileSync(resolve(here, 'public/printings.json'), 'utf8'));
const index = buildIndex(printings);

const cases = [
  ['OGN • 030a/298', 'OGN-030a/298'],
  // "3O0a" really reads as 300a: OGN-300*/298 and OGN-300/298 tie at distance 1, so no snap is right.
  ['0GN 3O0a/298', null],
  ['0GN 03Oa/298', 'OGN-030a/298'],
  ['OGN • O3Oa/2S8', 'OGN-030a/298'],
  ['OGN • 299*/298', 'OGN-299*/298'],
  ['OGN • 030/298', 'OGN-030/298'],
  ['OGN 247/298', 'OGN-247/298'],
  ['0GN . 275 / 2g8', 'OGN-275/298'],
  ['OGN030a/298', 'OGN-030a/298'],
  ['RAD • R01', 'RAD-R01'],
  ['RAD • SP1/005', 'RAD-SP1/005'],
  ['UNL • T04', 'UNL-T04'],
  ['ogn 30a', 'OGN-030a/298'], // manual add box style
  // A tall crop: the code is one line among flavour text, artist and copyright.
  ['cost to have me enter ready\n"I really need a new gun."\nOGN • 030a/298 League Splash Team • ©2025RGI', 'OGN-030a/298'],
  ['ASSAULT 2 (+2 while I\'m an attacker)\n\n0GN  247 / 298  Kudos Productions', 'OGN-247/298'],
  ['When you play me, discard 2.\nLeague Splash Team 2025RGI', null],
  ['ee a OGN * 247/298 7 Nudos Prod', 'OGN-247/298'], // the bullet read as "*"
  ['#@! ~~ ..', null],
  ['the quick brown fox', null],
  ['', null],
];

let fail = 0;
for (const [raw, want] of cases) {
  const r = snapCode(raw, index, 2);
  const got = r.printing?.code ?? null;
  const ok = got === want;
  if (!ok) fail++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${JSON.stringify(raw).padEnd(26)} -> ${String(got).padEnd(14)} dist=${r.dist ?? '-'} next=${r.runnerUp ?? '-'} parsed=${r.parsed?.code ?? '-'} ${r.reason ?? ''}`);
}

const jinx = printings.find((p) => p.code === 'OGN-030a/298');
for (const raw of ['Jinx\nDEMOLITIONIST', 'Jlnx\nDEM0LITIONIST', 'Daughter of the Void']) {
  console.log(`name ${JSON.stringify(raw)} vs ${jinx.name}: ${nameScore(raw, jinx)}`);
}

console.log(fail ? `${fail} failed` : 'all passed');
process.exit(fail ? 1 : 0);
