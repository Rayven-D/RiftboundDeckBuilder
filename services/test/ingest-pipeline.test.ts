import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { FileSnapshotStore } from '../src/adapters/file-snapshot-store.ts';
import { FileContentSource } from '../src/adapters/riot-content-client.ts';
import { IngestionError } from '../src/domain/errors.ts';
import { ingest, rawFileName, rederive } from '../src/domain/ingest-pipeline.ts';
import type { ContentSource } from '../src/domain/ports.ts';
import { FIXTURE_LAST_UPDATED, FIXTURE_PATH, FIXTURE_TEXT, VARIANT_RULES_PATH, fixture, setsOf } from './helpers.ts';

// Built at runtime so the repo never contains the key prefix literally (V-012).
const KEY_PREFIX = ['RGAPI', ''].join('-');

const textSource = (body: string): ContentSource => ({ description: 'test', fetchContents: () => Promise.resolve(body) });
const fixedNow = () => new Date('2026-12-08T12:00:00.000Z');

describe('ingest pipeline with FileSnapshotStore', () => {
  let dir: string;
  let store: FileSnapshotStore;
  beforeEach(async () => {
    dir = await mkdtemp(path.join(tmpdir(), 'rb-ingest-'));
    store = new FileSnapshotStore(dir);
    await writeFile(store.variantRulesFile, await readFile(VARIANT_RULES_PATH, 'utf8'));
  });
  afterEach(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  it('CARD-042/060/065: writes cards.json, cards.report.json and the raw response verbatim', async () => {
    const out = await ingest(new FileContentSource(FIXTURE_PATH), { store, region: 'AMERICAS', now: fixedNow });
    expect(await readdir(dir)).toEqual(expect.arrayContaining(['cards.json', 'cards.report.json', 'raw']));
    expect(rawFileName('2026-12-07T17:46:38.192749+00:00')).toBe('riot-contents-2026-12-07T17-46-38.192749+00-00.json');
    expect(await readFile(path.join(dir, 'raw', 'riot-contents-2026-12-07T17-46-38.000000+00-00.json'), 'utf8')).toBe(FIXTURE_TEXT);
    expect((await store.readSnapshot())?.catalogVersion).toBe(out.snapshot.catalogVersion);
    expect((await store.readReport())?.catalogVersion).toBe('0.3+2026-12-07T17:46:38.000000+00:00');
    expect((await readdir(dir)).some((f) => f.endsWith('.tmp'))).toBe(false);
  });

  it('CARD-061 AC17: two runs on the same response are byte-identical', async () => {
    await ingest(textSource(FIXTURE_TEXT), { store, region: 'AMERICAS', now: fixedNow });
    const first = await readFile(store.snapshotFile, 'utf8');
    await ingest(textSource(FIXTURE_TEXT), { store, region: 'AMERICAS', now: fixedNow });
    expect(await readFile(store.snapshotFile, 'utf8')).toBe(first);
  });

  it('--out: cards.json and the report go to another folder; rules and raw stay in the data folder', async () => {
    const out = await mkdtemp(path.join(tmpdir(), 'rb-out-'));
    try {
      const split = new FileSnapshotStore(dir, out);
      await ingest(textSource(FIXTURE_TEXT), { store: split, region: 'AMERICAS', now: fixedNow });
      expect((await readdir(out)).sort()).toEqual(['cards.json', 'cards.report.json']);
      expect(await readdir(dir)).not.toContain('cards.json');
      expect((await split.readSnapshot())?.variantRulesVersion).toBe('1');
    } finally {
      await rm(out, { recursive: true, force: true });
    }
  });

  it('CARD-064 AC1/AC17: a failed run leaves cards.json byte-for-byte unchanged', async () => {
    await ingest(textSource(FIXTURE_TEXT), { store, region: 'AMERICAS', now: fixedNow });
    const before = await readFile(store.snapshotFile);
    const reportBefore = await readFile(store.reportFile);
    const bad = fixture();
    delete setsOf(bad)[0]?.cards[0]?.['name'];
    await expect(ingest(textSource(JSON.stringify(bad)), { store, region: 'AMERICAS' })).rejects.toThrow(IngestionError);
    const flat = { lastUpdated: FIXTURE_LAST_UPDATED, sets: setsOf(fixture()) };
    await expect(ingest(textSource(JSON.stringify(flat)), { store, region: 'AMERICAS' })).rejects.toThrow(/data\.sets/u);
    await expect(ingest(textSource('{not json'), { store, region: 'AMERICAS' })).rejects.toThrow(/not valid JSON/u);
    expect(await readFile(store.snapshotFile)).toEqual(before);
    expect(await readFile(store.reportFile)).toEqual(reportBefore);
    // the raw file of the current snapshot is untouched; failed API bodies are kept separately
    expect(await store.readRaw(rawFileName(FIXTURE_LAST_UPDATED))).toBe(FIXTURE_TEXT);
    expect((await readdir(store.rawDir)).filter((f) => f.startsWith('riot-contents-failed-'))).toHaveLength(3);
  });

  it('CARD-041/055: re-derive applies new rules and a media base from the stored raw file, catalogVersion unchanged', async () => {
    const first = await ingest(textSource(FIXTURE_TEXT), { store, region: 'EUROPE', now: fixedNow });
    await writeFile(
      store.variantRulesFile,
      JSON.stringify({ version: '2', rules: [{ id: 'VR-X', when: { field: 'rarityId', equals: 'showcase' }, kind: 'showcase', source: 'test' }] }),
    );
    const out = await rederive(store, { mediaBaseUrl: 'https://example.test' });
    expect(out.snapshot.catalogVersion).toBe(first.snapshot.catalogVersion);
    expect(out.snapshot.variantRulesVersion).toBe('2');
    expect(out.snapshot.fetchedAt).toBe(first.snapshot.fetchedAt);
    expect(out.snapshot.source.region).toBe('EUROPE');
    const p = out.snapshot.printings.find((x) => x.printingId === 'OGN-205a/298');
    expect(p?.variant.kind).toBe('showcase');
    expect(p?.art.fullUrl).toBe('https://example.test/media/en/ogn205a298card_image_mockup.png');
  });

  it('CARD-067: one ingest run makes exactly one request to the content source', async () => {
    let requests = 0;
    const counting: ContentSource = {
      description: 'counting stub',
      fetchContents: () => {
        requests += 1;
        return Promise.resolve(FIXTURE_TEXT);
      },
    };
    await ingest(counting, { store, region: 'AMERICAS', now: fixedNow });
    expect(requests).toBe(1);
    await rederive(store); // a re-derive reads the stored raw response and makes none
    expect(requests).toBe(1);
  });

  it('CARD-005 AC15: data/ holds no image file', async () => {
    await ingest(textSource(FIXTURE_TEXT), { store, region: 'AMERICAS' });
    const files = await readdir(dir, { recursive: true });
    expect(files.filter((f) => /\.(png|jpe?g|webp|gif|svg)$/iu.test(f))).toEqual([]);
  });

  it('CARD-002 AC17: no key prefix anywhere in data/', async () => {
    await ingest(textSource(FIXTURE_TEXT), { store, region: 'AMERICAS' });
    for (const f of ['cards.json', 'cards.report.json']) expect(await readFile(path.join(dir, f), 'utf8')).not.toContain(KEY_PREFIX);
  });

  it('readSnapshot returns null when there is no snapshot; no rules file → empty rule list', async () => {
    expect(await store.readSnapshot()).toBeNull();
    const empty = await mkdtemp(path.join(tmpdir(), 'rb-empty-'));
    expect(await new FileSnapshotStore(empty).readVariantRules()).toEqual({ version: '0', rules: [] });
    await rm(empty, { recursive: true, force: true });
  });
});
