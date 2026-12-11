// H-1102 spike: quick check of the snap logic on sample OCR strings.
// Run from the repo root: node spikes/card-scan/test-snap.mjs
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildIndex, snapCode, nameScore, buildNameIndex, matchNames } from './public/js/snap.js';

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
  // A tall crop: the code is one line among flavour text, artist and copyright.
  ['cost to have me enter ready\n"I really need a new gun."\nOGN • 030a/298 League Splash Team • ©2025RGI', 'OGN-030a/298'],
  ['ASSAULT 2 (+2 while I\'m an attacker)\n\n0GN  247 / 298  Kudos Productions', 'OGN-247/298'],
  ['When you play me, discard 2.\nLeague Splash Team 2025RGI', null],
  ['ee a OGN * 247/298 7 Nudos Prod', 'OGN-247/298'], // the bullet read as "*"
  // RJ's log 2026-12-11: OCR dropped the /size; these must not snap to RAD-010/167 or RAD-167/167.
  ['2 I\n\n4\n\nRAD 1d Bae EN\n\nof Rudd Productions', 'RAD-010/167', 'partial'],
  ['i They pledged to serve the dynasty\n\nRAD 167 EN\n\n/ Kudos Productic', 'RAD-167/167', 'partial'],
  ['RAD 120/167 * EN', 'RAD-120/167'],
  // RJ's log 2026-12-11 (round 6): partial reads of Battle Mistress SFD-203/221, not the Gold token.
  ['SFD 203/2', 'SFD-203/221'],
  ['SFD 203', 'SFD-203/221'],
  ['SFD T03', 'SFD-T03'],
  ['Finis probe trsapipear VEN 31/166 EN', 'VEN-031/166'],
  ['SFD\n240/221 ayy a My', 'SFD-240/221'], // sparse OCR split the code over two lines
  ['#@! ~~ ..', null],
  ['the quick brown fox', null],
  ['', null],
];

let fail = 0;
// A third column 'partial' means: the read must be flagged partial (it can never lock by itself).
for (const [raw, want, mustBePartial] of cases) {
  const r = snapCode(raw, index, 2);
  const got = r.printing?.code ?? null;
  const ok = got === want && (!mustBePartial || r.partial === true) && !(want && /^SFD-203/.test(want) && !r.partial);
  if (!ok) fail++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${JSON.stringify(raw).padEnd(26)} -> ${String(got).padEnd(14)} dist=${r.dist ?? '-'} next=${r.runnerUp ?? '-'} parsed=${r.parsed?.code ?? '-'}${r.partial ? ' PARTIAL' : ''} ${r.reason ?? ''}`);
}

// The add-by-code box may match short forms.
for (const [raw, want] of [['ogn 30a', 'OGN-030a/298'], ['rad 30', 'RAD-030/167']]) {
  const got = snapCode(raw, index, 2, { allowShort: true }).printing?.code ?? null;
  if (got !== want) fail++;
  console.log(`${got === want ? 'ok  ' : 'FAIL'} manual ${JSON.stringify(raw)} -> ${got}`);
}
const names = buildNameIndex(printings);
for (const [raw, want] of [['vw - oy\nReady your units and give them this turn\nRaucous Anthem\nMake them remember you', 'Raucous Anthem'], ['N B gear\nSanctum Conservator\nWhen you play a card', 'Sanctum Conservator'], ['Jinx\nDEMOLITIONIST', 'Jinx, Demolitionist'], ['a ee ss\n!! r', null], ['LEGEND SIVIR\nBattle Mistress', 'Battle Mistress'], ['LEGEND SIVIR', null]]) {
  const m = matchNames(raw, names)[0];
  const got = m && m.score >= 0.8 ? m.card.name : null;
  if (got !== want) fail++;
  console.log(`${got === want ? 'ok  ' : 'FAIL'} name ${JSON.stringify(raw.slice(0, 30))} -> ${got} (${m?.score ?? '-'})`);
}
const jinx = printings.find((p) => p.code === 'OGN-030a/298');
for (const raw of ['Jinx\nDEMOLITIONIST', 'Jlnx\nDEM0LITIONIST', 'Daughter of the Void']) {
  console.log(`name ${JSON.stringify(raw)} vs ${jinx.name}: ${nameScore(raw, jinx)}`);
}

console.log(fail ? `${fail} failed` : 'all passed');
process.exit(fail ? 1 : 0);
