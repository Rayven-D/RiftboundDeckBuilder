import { provideTestStores } from '../../core/storage/testing/test-stores';
import { TestBed } from '@angular/core/testing';
import committedSnapshot from '../../../../../data/cards.json';
import { createBrowserStores } from '../storage/browser-stores';
import { MemoryBackend } from '../storage/kv-backend';
import { DEV_SAMPLE_KEY, CardData } from './card-data';
import { catalogFromSnapshot, SNAPSHOT_SCHEMA_VERSION, type CardSnapshotFile } from './card-snapshot';
import { provideCardSnapshot, snapshotOf } from './testing/card-snapshot';
import { generateLargeSample } from '../../shared/collection/sample-data';
import { planTestLoad } from '../../shared/collection/test-data';

const CATALOG = generateLargeSample(150).catalog;

function setup(load: () => Promise<CardSnapshotFile> = () => Promise.reject(new Error('chunk failed'))) {
  const stores = createBrowserStores(new MemoryBackend(), {
    now: () => Date.now(),
    changed: () => undefined,
    readOnly: () => false,
  });
  const snapshot = vi.fn(load);
  TestBed.configureTestingModule({ providers: [provideTestStores(stores), provideCardSnapshot(snapshot)] });
  return { stores, snapshot, cardData: TestBed.inject(CardData) };
}

describe('CardData and the card snapshot (ADR-0013 decisions 2 and 3, H-942)', () => {
  afterEach(() => vi.restoreAllMocks());

  it('ADR-0013 D3 the catalog comes from the bundled snapshot: cards by cardKey, printings by printingId, its catalogVersion, no fetch', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const { cardData, snapshot } = setup(async () => snapshotOf(CATALOG));
    const result = await cardData.loadCatalog();
    if (result.status !== 'ok') throw new Error('no catalog');
    expect(result.catalog.catalogVersion).toBe(CATALOG.catalogVersion);
    expect(result.catalog.cards).toEqual(CATALOG.cards);
    expect(result.catalog.printings).toEqual(CATALOG.printings);
    expect(snapshot).toHaveBeenCalledTimes(1);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('ADR-0013 D3 sets come in setOrder, as GET /api/sets gave them, whatever order the file holds', () => {
    const file = snapshotOf(CATALOG);
    file.sets = [
      { code: 'AAA', name: 'Third', setOrder: 2, releaseStatus: null, printingCount: 0 },
      { code: 'BBB', name: 'First', setOrder: 0, releaseStatus: null, printingCount: 0 },
      { code: 'CCC', name: 'Second', setOrder: 1, releaseStatus: null, printingCount: 0 },
    ];
    expect(catalogFromSnapshot(file)!.sets.map((s) => s.name)).toEqual(['First', 'Second', 'Third']);
  });

  it('ADR-0013 D3 the snapshot is loaded once per session: a second load reuses it', async () => {
    const { cardData, snapshot } = setup(async () => snapshotOf(CATALOG));
    await cardData.loadCatalog();
    await cardData.loadSnapshotCatalog();
    expect(snapshot).toHaveBeenCalledTimes(1);
  });

  it('ADR-0013 D3 a chunk that fails to load is an error (as the failed /api fetch was), and reload() loads it again', async () => {
    const { cardData, snapshot } = setup();
    expect((await cardData.loadCatalog()).status).toBe('error');
    expect((await cardData.loadCatalog()).status).toBe('error');
    expect(snapshot).toHaveBeenCalledTimes(1); // the failure is kept until a reload or a source change (H-679)
    snapshot.mockImplementation(async () => snapshotOf(CATALOG));
    expect((await cardData.reload()).status).toBe('ok');
    expect(snapshot).toHaveBeenCalledTimes(2);
  });

  it('ADR-0013 D3 a snapshot with no cards (the placeholder before the first live ingest) is an error, not an empty catalog', async () => {
    const empty = { ...snapshotOf(CATALOG), sets: [], cards: [], printings: [] };
    const { cardData } = setup(async () => empty);
    expect((await cardData.loadCatalog()).status).toBe('error');
    expect(catalogFromSnapshot(empty)).toBeNull();
  });

  it('ADR-0013 D2 the committed data/cards.json is the live snapshot in the ingest schema 0.3 (H-943)', () => {
    const file = committedSnapshot as unknown as CardSnapshotFile;
    expect(file.schemaVersion).toBe(SNAPSHOT_SCHEMA_VERSION);
    expect(file.catalogVersion).toBe(`0.3+${file.source.lastUpdated}`);
    for (const list of [file.sets, file.cards, file.printings]) expect(Array.isArray(list)).toBe(true);
    const view = catalogFromSnapshot(file);
    if (!view) throw new Error('the committed snapshot holds no cards');
    for (const card of file.cards) expect(view.printings[card.defaultPrintingId]).toBeDefined();
    // CARD-055/056: every printing links its full card face (card_image_mockup) on Riot's media host (RJ 2026-12-09).
    const base = 'https://map.rgpub.io/public/riftbound/latest/';
    expect(file.source.mediaBaseUrl).toBe(base);
    const linked = file.printings.filter(
      (p) => p.art.fullUrl?.startsWith(`${base}media/`) && p.art.fullUrl.endsWith('card_image_mockup.png') && p.art.thumbnailUrl === p.art.fullUrl,
    );
    expect(linked.length).toBe(file.printings.length);
  });

  it('SPEC-001 0.5 a snapshot in another schema is an error, not a misread catalog', () => {
    expect(catalogFromSnapshot({ ...snapshotOf(CATALOG), schemaVersion: '0.2' })).toBeNull();
  });
});

describe('CardData and test data (SPEC-013 TEST-024, H-205)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.removeItem(DEV_SAMPLE_KEY);
  });

  it('TEST-024 / AC 5 a stored test-data-150 collection gets the generated catalog for 150 with no snapshot load and no dev key', async () => {
    const { stores, cardData, snapshot } = setup();
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const plan = planTestLoad(generateLargeSample(150), 150, null, '2026-11-25T12:00:00.000Z');
    await stores.raw.collection.save(plan.collection);
    expect(localStorage.getItem(DEV_SAMPLE_KEY)).toBeNull();
    const result = await cardData.loadCatalog();
    expect(result.status).toBe('ok');
    if (result.status !== 'ok') return;
    expect(Object.keys(result.catalog.cards)).toEqual(Object.keys(generateLargeSample(150).catalog.cards));
    for (const k of Object.keys(plan.collection.cards)) expect(result.catalog.cards[k]).toBeDefined();
    expect(snapshot).not.toHaveBeenCalled();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('TEST-024 a test-data-5000 collection resolves every stored printing in the generated catalog', async () => {
    const { stores, cardData } = setup();
    const plan = planTestLoad(generateLargeSample(5000), 5000, null, '2026-11-25T12:00:00.000Z');
    await stores.raw.collection.save(plan.collection);
    const result = await cardData.loadCatalog();
    if (result.status !== 'ok') throw new Error('no catalog');
    for (const c of Object.values(plan.collection.cards))
      for (const id of Object.keys(c.byPrinting)) expect(result.catalog.printings[id]).toBeDefined();
  });

  it('TEST-030 / TEST-024 an empty collection with a test marker is not test data: the snapshot catalog is used', async () => {
    const { stores, cardData, snapshot } = setup();
    await stores.raw.collection.save({ schemaVersion: 1, updatedAt: '', catalogVersion: 'test-data-150', cards: {} });
    expect((await cardData.loadCatalog()).status).toBe('error');
    expect(snapshot).toHaveBeenCalled();
  });

  it('TEST-033 / AC 12 loadSnapshotCatalog reads the snapshot even while test data is stored (imports resolve against real card data)', async () => {
    const { stores, cardData, snapshot } = setup(async () => snapshotOf(CATALOG));
    const plan = planTestLoad(generateLargeSample(5000), 5000, null, '2026-11-25T12:00:00.000Z');
    await stores.raw.collection.save(plan.collection);
    expect((await cardData.loadCatalog()).status).toBe('ok'); // the generated catalog, no snapshot load
    expect(snapshot).not.toHaveBeenCalled();
    const real = await cardData.loadSnapshotCatalog();
    if (real.status !== 'ok') throw new Error('no catalog');
    expect(real.catalog.catalogVersion).toBe(CATALOG.catalogVersion);
    expect(Object.keys(real.catalog.cards)).toHaveLength(Object.keys(CATALOG.cards).length);
    expect(snapshot).toHaveBeenCalledTimes(1);
  });

  it('TEST-024 the catalog follows the marker: after a Remove the next load goes back to the snapshot', async () => {
    const { stores, cardData, snapshot } = setup();
    const plan = planTestLoad(generateLargeSample(150), 150, null, '2026-11-25T12:00:00.000Z');
    await stores.raw.collection.save(plan.collection);
    expect((await cardData.loadCatalog()).status).toBe('ok');
    await stores.raw.collection.save({ ...plan.collection, catalogVersion: '', cards: {} });
    expect((await cardData.loadCatalog()).status).toBe('error');
    expect(snapshot).toHaveBeenCalled();
  });
});
