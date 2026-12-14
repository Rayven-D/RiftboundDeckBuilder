// npm run ingest:cards [-- --from <raw.json>] [--data-dir <dir>] [--out <dir>] [--region <R>] [--rederive]
// Fetches riftbound-content-v1 (or reads a local raw file), keeps the raw response in
// data/raw/, and writes data/cards.json + data/cards.report.json (SPEC-001).
import path from 'node:path';
import { parseArgs } from 'node:util';
import { FileSnapshotStore } from '../adapters/file-snapshot-store.ts';
import { FileContentSource, RiotContentClient } from '../adapters/riot-content-client.ts';
import { loadConfig } from '../config.ts';
import { IngestionError } from '../domain/errors.ts';
import { ingest, rederive, type IngestOutcome } from '../domain/ingest-pipeline.ts';
import type { ContentSource } from '../domain/ports.ts';
import type { RiotRegion } from '../domain/types.ts';

const HELP = `Usage: npm run ingest:cards -- [options]

  --from <file>       read a raw riftbound-content-v1 response from a file (no API call)
  --data-dir <dir>    data folder: variant-rules.json, raw/ and, by default, the output
                      (default: DATA_DIR or <project>/data)
  --out <dir>         write cards.json and cards.report.json here instead of the data folder
                      (npm run ingest:fixture uses it, so the committed data/cards.json is untouched)
  --region <region>   AMERICAS | ASIA | EUROPE (default: RIOT_REGION or AMERICAS)
  --rederive          rebuild cards.json from the stored raw file with the current
                      data/variant-rules.json (no API call)
  --help              show this help

Without --from or --rederive, RIOT_API_KEY must be set (in the project-root .env).
RIOT_MEDIA_BASE_URL (optional) is the base address of Riot's media[].url; unset = https://map.rgpub.io/public/riftbound/<data.version>/,
set to an empty value = no image URLs.`;

function summarize(o: IngestOutcome, outDir: string): string {
  const r = o.report;
  const variants = Object.entries(r.variantCounts)
    .filter(([, n]) => n > 0)
    .map(([k, n]) => `${k} ${n}`)
    .join(', ');
  const lines = [
    `catalogVersion ${r.catalogVersion}`,
    `sets ${o.snapshot.sets.length}, cards ${o.snapshot.cards.length}, printings ${o.snapshot.printings.length}`,
    `added ${r.addedPrintings.length}, removed ${r.removedPrintings.length}, new sets [${r.newSets.join(', ')}]`,
    `unmapped types ${r.unmappedTypes.length}, source overrides ${r.sourceOverrides.length}, field conflicts ${r.fieldConflicts.length}, collector collisions ${r.collectorCollisions.length}`,
    `public-code mismatches ${r.publicCodeMismatches.length}, set-id mismatches ${r.setIdMismatches.length}, champion tag unresolved ${r.championTagUnresolved.length}, mismatched ${r.championTagMismatches.length}, legends without a friendlyName ${r.legendNoChampion.length}`,
    `variants: ${variants}`,
    `new properties [${r.newProperties.join(', ')}], media base ${o.snapshot.source.mediaBaseUrl ?? '(empty: image URLs null)'}`,
    `wrote ${path.join(outDir, 'cards.json')} and cards.report.json; raw: ${o.rawFile}`,
  ];
  return lines.join('\n');
}

async function main(): Promise<number> {
  const { values } = parseArgs({
    options: {
      from: { type: 'string' },
      'data-dir': { type: 'string' },
      out: { type: 'string' },
      region: { type: 'string' },
      rederive: { type: 'boolean', default: false },
      help: { type: 'boolean', default: false },
    },
    strict: true,
  });
  if (values.help) {
    console.log(HELP);
    return 0;
  }
  const config = loadConfig({
    ...process.env,
    ...(values['data-dir'] ? { DATA_DIR: values['data-dir'] } : {}),
    ...(values.region ? { RIOT_REGION: values.region } : {}),
  });
  const outDir = values.out ? path.resolve(values.out) : config.dataDir;
  const store = new FileSnapshotStore(config.dataDir, outDir);

  if (values.rederive) {
    console.log(summarize(await rederive(store, { mediaBaseUrl: config.riotMediaBaseUrl }), outDir));
    return 0;
  }

  let source: ContentSource;
  if (values.from) {
    source = new FileContentSource(path.resolve(values.from));
  } else if (config.riotApiKey) {
    source = new RiotContentClient({ apiKey: config.riotApiKey, region: config.riotRegion });
  } else {
    console.error('RIOT_API_KEY is not set. Put it in the project-root .env, or use --from <raw.json>.');
    return 2;
  }
  console.log(`ingesting from ${source.description}`);
  const outcome = await ingest(source, {
    store,
    region: config.riotRegion as RiotRegion,
    mediaBaseUrl: config.riotMediaBaseUrl,
  });
  console.log(summarize(outcome, outDir));
  return 0;
}

main().then(
  (code) => {
    process.exitCode = code;
  },
  (e: unknown) => {
    if (e instanceof IngestionError) console.error(`${e.message}\nThe previous snapshot was left unchanged.`);
    else console.error(`ingest failed: ${(e as Error).message}\nThe previous snapshot was left unchanged.`);
    process.exitCode = 1;
  },
);
