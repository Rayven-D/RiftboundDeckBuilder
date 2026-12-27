/**
 * H-1513: SPEC-021 PRICE-080 to PRICE-082, PRICE-090 (Home's notice), PRICE-100, PRICE-101 and PRICE-112 in the
 * browser: `PriceData` (when the document is read, the cache, when prices show) and the shared chip hosts
 * (`app-card-price`, `app-price-attribution`). The document is invented fixture data; no network.
 */
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { TcgPriceDoc } from '@shared/tcg-prices';
import { SyncService } from '../sync/sync.service';
import { STORAGE_KEYS } from '../storage/local-stores';
import { PRICE_READ_EVERY_MS, PRICE_RETRY_AFTER_MS, PriceData } from './price-data';
import { PRICE_CACHE_KEY, PRICE_ENV, PRICE_READER, PriceNotice, SYNC_LOG_KEY } from './price-notice';
import { CardPrice, PriceAttribution } from '../../shared/prices/card-price';

const DOC: TcgPriceDoc = {
  schemaVersion: 1,
  enabled: true,
  source: 'tcgcsv',
  categoryId: 89,
  currency: 'USD',
  buildAt: '2026-12-14T20:06:31+0000',
  syncedAt: '2026-12-14T21:00:00.000Z',
  p: { 'OGN-099a': { id: 652799, f: 2.35 }, 'OGN-012': { id: 900012, n: 0.4, f: 1.1 } },
  stats: { linked: 2, nameMismatch: [], noMatch: [], unlinkedProducts: 0, requests: 1 },
};
const HOUR = 60 * 60 * 1000;

class MemStorage {
  readonly map = new Map<string, string>();
  getItem = (k: string) => this.map.get(k) ?? null;
  setItem = (k: string, v: string) => void this.map.set(k, v);
}

let now: number;
let storage: MemStorage;
let read: ReturnType<typeof vi.fn<() => Promise<unknown>>>;
let signedIn: ReturnType<typeof signal<boolean>>;
let showPrices: ReturnType<typeof signal<boolean>>;

/** Home's footer rule (HOME-005), in the shell's light service. */
const homeNotice = () => TestBed.inject(PriceNotice).homeNotice();

function setup(cache?: { readAt: number; doc: unknown }): PriceData {
  if (cache) storage.setItem(PRICE_CACHE_KEY, JSON.stringify(cache));
  TestBed.configureTestingModule({
    providers: [
      { provide: SyncService, useValue: { signedIn, showPrices } },
      { provide: PRICE_READER, useValue: read },
      { provide: PRICE_ENV, useValue: { now: () => now, storage } },
    ],
  });
  return TestBed.inject(PriceData);
}

beforeEach(() => {
  TestBed.resetTestingModule();
  now = Date.UTC(2026, 11, 15, 12);
  storage = new MemStorage();
  read = vi.fn(() => Promise.resolve(DOC as unknown));
  signedIn = signal(false);
  showPrices = signal(true);
});

describe('SPEC-021 PRICE-112: read at most once a day, only when a page asks', () => {
  it('PRICE-112 / AC 20: nothing is read until a page about to show a price calls want()', () => {
    const p = setup();
    expect(read).not.toHaveBeenCalled();
    expect(p.shown()).toBe(false);
    expect(homeNotice()).toBe(true); // AC 21: a fresh signed-out browser shows Home's notice with no read
    expect(read).not.toHaveBeenCalled();
  });

  it('PRICE-112 / AC 23: read 3 h ago, three more asks make no read; 25 h later exactly one read', async () => {
    const p = setup({ readAt: now - 3 * HOUR, doc: DOC });
    p.want();
    p.want();
    p.want();
    expect(read).not.toHaveBeenCalled();
    expect(p.shown()).toBe(true);
    now += 22 * HOUR; // 25 h after the read
    p.want();
    p.want();
    await p.settled();
    expect(read).toHaveBeenCalledTimes(1);
    expect(JSON.parse(storage.getItem(PRICE_CACHE_KEY)!).readAt).toBe(now);
    expect(PRICE_READ_EVERY_MS).toBe(24 * HOUR);
  });

  it('PRICE-112 / AC 23: the cache key is outside rift.* so sign-out (which clears rift.*) keeps it', () => {
    expect(PRICE_CACHE_KEY.startsWith('rift.')).toBe(false);
  });

  it('PRICE-112: the chips show the skeleton while the first read runs, then the prices', async () => {
    const p = setup();
    p.want();
    expect(p.pending()).toBe(true);
    await p.settled();
    expect(p.pending()).toBe(false);
    expect(p.shown()).toBe(true);
  });
});

describe('SPEC-021 PRICE-080 to PRICE-082: the switch', () => {
  it('PRICE-082: a signed-out visitor sees prices', async () => {
    const p = setup();
    p.want();
    await p.settled();
    expect(p.shown()).toBe(true);
  });

  it('PRICE-081 / AC 19: switch off, nothing shows and want() reads nothing; on again applies at once, no reload', async () => {
    signedIn.set(true);
    showPrices.set(false);
    const p = setup();
    p.want();
    expect(read).not.toHaveBeenCalled();
    expect(p.shown()).toBe(false);
    expect(p.pending()).toBe(false);
    showPrices.set(true);
    TestBed.tick(); // the page is still open: the read it asked for runs now, with no new want()
    await p.settled();
    expect(read).toHaveBeenCalledTimes(1);
    expect(p.shown()).toBe(true);
  });
});

describe('HOME-005 / PRICE-090: Home\'s notice and the switch (the shell\'s light service)', () => {
  it('AC 21: the switch off in the sync log hides Home\'s notice from the first frame; on again shows it', () => {
    expect(SYNC_LOG_KEY).toBe(STORAGE_KEYS.syncLog);
    storage.setItem(SYNC_LOG_KEY, JSON.stringify({ showPrices: false }));
    setup();
    expect(homeNotice()).toBe(false);
    TestBed.inject(PriceNotice).switchOn.set(true);
    expect(homeNotice()).toBe(true);
    expect(read).not.toHaveBeenCalled();
  });
});

describe('SPEC-021 PRICE-100, PRICE-101: site-wide off, no document', () => {
  it('PRICE-100 / AC 21, AC 22: enabled false: no prices, and Home\'s footer has no notice', () => {
    const p = setup({ readAt: now, doc: { ...DOC, enabled: false } });
    expect(p.shown()).toBe(false);
    expect(homeNotice()).toBe(false);
  });

  it('PRICE-101 / AC 22: no document or schemaVersion 2: no prices, no notice on Home, and no error', async () => {
    read.mockResolvedValue(null);
    const p = setup();
    p.want();
    await p.settled();
    expect(p.shown()).toBe(false);
    expect(homeNotice()).toBe(false);
    TestBed.resetTestingModule();
    storage = new MemStorage();
    const q = setup({ readAt: now, doc: { ...DOC, schemaVersion: 2 } });
    expect(q.shown()).toBe(false);
  });

  it('PRICE-101: a failed read keeps what was cached and shows no error', async () => {
    read.mockRejectedValue(new Error('offline'));
    const p = setup({ readAt: now - 30 * HOUR, doc: DOC });
    p.want();
    await p.settled();
    expect(p.shown()).toBe(true);
    expect(p.loading()).toBe(false);
  });

  it('PRICE-112 / PRICE-101 / AC 35 / SCAN-108 (g) AC 141 (e) (H-1541): a failed read is not repeated for every new chip; one new read after 5 minutes', async () => {
    read.mockRejectedValue(new Error('offline'));
    const p = setup();
    for (let i = 0; i < 5; i++) {
      TestBed.createComponent(Host).detectChanges(); // a new chip asks by itself
      await p.settled();
      expect(p.pending()).toBe(false);
    }
    expect(read).toHaveBeenCalledTimes(1);
    now += PRICE_RETRY_AFTER_MS - 1;
    TestBed.createComponent(Host).detectChanges();
    expect(read).toHaveBeenCalledTimes(1);
    now += 1;
    read.mockResolvedValue(DOC);
    TestBed.createComponent(Host).detectChanges();
    await p.settled();
    expect(read).toHaveBeenCalledTimes(2);
    expect(p.shown()).toBe(true);
  });

  it('PRICE-081 / PRICE-112 / AC 35 / SCAN-108 (g) AC 141 (e) (H-1541): after a failed read, the switch turned off and on reads at once', async () => {
    read.mockRejectedValueOnce(new Error('offline'));
    signedIn.set(true);
    const p = setup();
    p.want();
    await p.settled();
    showPrices.set(false);
    TestBed.tick();
    showPrices.set(true);
    TestBed.tick();
    await p.settled();
    expect(read).toHaveBeenCalledTimes(2);
    expect(p.shown()).toBe(true);
  });

  it('PRICE-112 / AC 35: 30 chips ask after a failed first read up to 4 minutes later: one read, no error; at 5 minutes a second; a reload (a new service) reads at once', async () => {
    read.mockRejectedValue(new Error('offline'));
    const p = setup();
    p.want();
    await p.settled();
    for (let i = 0; i < 30; i++) p.want();
    now += PRICE_RETRY_AFTER_MS - 1;
    for (let i = 0; i < 30; i++) p.want();
    expect(read).toHaveBeenCalledTimes(1);
    expect(p.shown()).toBe(false);
    expect(p.pending()).toBe(false);
    now += 1;
    p.want();
    await p.settled();
    expect(read).toHaveBeenCalledTimes(2);
    TestBed.resetTestingModule(); // a page reload: a new service remembers no failure
    read.mockClear();
    const reloaded = setup();
    reloaded.want();
    await reloaded.settled();
    expect(read).toHaveBeenCalledTimes(1);
  });

  it('PRICE-112 / PRICE-101 / AC 35 / SCAN-108 (g) AC 141 (a): the scan screen opens inside the wait after a failed read with a 30 h old cache: exactly one read; a chip in the same minute reads nothing', async () => {
    read.mockRejectedValueOnce(new Error('offline'));
    const p = setup({ readAt: now - 30 * HOUR, doc: DOC });
    p.want(); // Collection's chip: the read fails
    await p.settled();
    now += 60_000;
    read.mockResolvedValue(DOC);
    p.want(); // a chip, also one on the scan screen: still waits
    expect(read).toHaveBeenCalledTimes(1);
    p.want({ scanScreen: true });
    p.want({ scanScreen: true }); // a read already running is not doubled
    p.want();
    await p.settled();
    expect(read).toHaveBeenCalledTimes(2);
    expect(p.shown()).toBe(true);
  });

  it('PRICE-112 / AC 35 / SCAN-108 (g) AC 141 (a): the scan screen opens with a document 3 h old (even just after a failed read): no read', async () => {
    const p = setup({ readAt: now - 3 * HOUR, doc: DOC });
    p.want({ scanScreen: true });
    expect(read).not.toHaveBeenCalled();
    expect(p.shown()).toBe(true);
  });

  it('PRICE-112 / PRICE-101 / SPEC-021 AC 36 (H-1558): no document is remembered for 1 hour only: dialogs, a reload and the scan screen read nothing for 59 minutes, 1 read after 60, then 24 h', async () => {
    const MIN = 60_000;
    const t0 = now;
    read.mockResolvedValueOnce(null); // not written yet
    let p = setup();
    p.want();
    await p.settled();
    expect(read).toHaveBeenCalledTimes(1);
    expect(p.shown()).toBe(false);
    expect(JSON.parse(storage.getItem(PRICE_CACHE_KEY)!)).toEqual({ readAt: t0, doc: null });
    // The document is written at 10:10.
    now = t0 + 30 * MIN;
    p.want();
    TestBed.resetTestingModule(); // a reload
    p = setup();
    p.want();
    now = t0 + 59 * MIN;
    p.want({ scanScreen: true });
    expect(read).toHaveBeenCalledTimes(1);
    expect(p.shown()).toBe(false);
    now = t0 + 60 * MIN;
    p.want();
    await p.settled();
    expect(read).toHaveBeenCalledTimes(2);
    expect(p.shown()).toBe(true);
    now = t0 + 60 * MIN + 24 * HOUR - MIN;
    p.want();
    expect(read).toHaveBeenCalledTimes(2);
  });

  it('PRICE-112 / SPEC-021 AC 36: a document that is switched off or malformed is a document: no read 1.5 hours later', () => {
    for (const doc of [{ ...DOC, enabled: false }, { schemaVersion: 1 }, 'x']) {
      TestBed.resetTestingModule();
      const p = setup({ readAt: now - 1.5 * HOUR, doc });
      p.want();
      p.want({ scanScreen: true });
      expect(read).not.toHaveBeenCalled();
      expect(p.shown()).toBe(false);
    }
  });

  it('SCAN-108 (g) / SPEC-020 AC 141 (a): a read 30 min ago found no document: the scan screen reads nothing; 61 min ago: 1 read', async () => {
    let p = setup({ readAt: now - 30 * 60_000, doc: null });
    p.want({ scanScreen: true });
    expect(read).not.toHaveBeenCalled();
    TestBed.resetTestingModule();
    p = setup({ readAt: now - 61 * 60_000, doc: null });
    p.want({ scanScreen: true });
    p.want();
    await p.settled();
    expect(read).toHaveBeenCalledTimes(1);
    expect(p.shown()).toBe(true);
  });

  it('PRICE-112 / PRICE-081 / SCAN-108 (g) AC 141 (a): the scan screen opens with the switch off: no read, and none later by itself', async () => {
    signedIn.set(true);
    showPrices.set(false);
    const p = setup();
    p.want({ scanScreen: true });
    TestBed.tick();
    expect(read).not.toHaveBeenCalled();
    expect(p.pending()).toBe(false);
  });

  it('PRICE-101 / AC 35 / SCAN-108 (h) AC 141 (d): a failed first read on the scan screen shows nothing: no document, no error, not loading', async () => {
    read.mockRejectedValue(new Error('offline'));
    const p = setup();
    p.want({ scanScreen: true });
    expect(p.pending()).toBe(true); // the placeholders show while the first read runs
    await p.settled();
    expect(p.shown()).toBe(false);
    expect(p.pending()).toBe(false);
    expect(p.doc()).toBeNull();
    p.want({ scanScreen: true }); // closed and opened again, the connection back: one read at once
    expect(read).toHaveBeenCalledTimes(2);
  });

  it('PRICE-113 / AC 33: there is no stale cut-off: prices built weeks ago still show, and the line says their date', () => {
    setup({ readAt: now, doc: { ...DOC, buildAt: '2026-10-05T20:06:31+0000' } });
    const f = TestBed.createComponent(Host);
    f.detectChanges();
    expect(f.nativeElement.querySelector('app-card-price a').textContent).toContain('$2.35');
    expect(f.nativeElement.querySelector('app-price-attribution').textContent).toContain('Prices from TCGplayer, updated Oct 5, 2026');
  });

  it('PRICE-050: a price is drawn only inside the price chip, which is not the OWN-170 meta chip', () => {
    setup({ readAt: now, doc: DOC });
    const f = TestBed.createComponent(Host);
    f.detectChanges();
    const el = f.nativeElement as HTMLElement;
    expect(el.querySelector('app-price-chip .chip')!.textContent).toContain('$2.35');
    expect(el.querySelector('app-meta-chip')).toBeNull();
    el.querySelectorAll('app-price-chip').forEach((c) => c.remove());
    expect(el.textContent).not.toContain('$');
  });

  it('PRICE-101 (H-1546): with no prices the attribution takes no room (its host is display none, so its margin is gone)', () => {
    setup({ readAt: now, doc: null });
    const f = TestBed.createComponent(Host);
    f.detectChanges();
    const host = f.nativeElement.querySelector('app-price-attribution') as HTMLElement;
    expect(host.classList.contains('attribution-host')).toBe(false);
    expect(getComputedStyle(host).display).toBe('none');
  });
});

@Component({
  imports: [CardPrice, PriceAttribution],
  template: `<app-card-price [cardName]="name()" [printingLabel]="label()" [printingId]="pid()" [mark]="mark()" [link]="link()" /><app-price-attribution />`,
})
class Host {
  readonly name = signal('Darius, Trifarian');
  readonly label = signal('OGN-099a Alt art');
  readonly pid = signal<string | null>('OGN-099a');
  readonly mark = signal<'f' | null>(null);
  readonly link = signal(true);
}

describe('SPEC-021 PRICE-052, PRICE-053, PRICE-060, PRICE-090: the card price chip and the attribution', () => {
  it('PRICE-052 / PRICE-053 / AC 11: an <a> to the product page, new tab, noopener noreferrer, no query string, its name', async () => {
    setup({ readAt: now, doc: DOC });
    const f = TestBed.createComponent(Host);
    f.detectChanges();
    await f.whenStable();
    const a = f.nativeElement.querySelector('app-card-price a') as HTMLAnchorElement;
    expect(a.getAttribute('href')).toBe('https://www.tcgplayer.com/product/652799');
    expect(a.target).toBe('_blank');
    expect(a.rel.split(' ')).toEqual(expect.arrayContaining(['noopener', 'noreferrer']));
    expect(a.getAttribute('aria-label')).toBe('Darius, Trifarian, OGN-099a Alt art: $2.35 on TCGplayer, opens in a new tab');
    expect(a.textContent).toContain('$2.35');
  });

  it('PRICE-052 / SCAN-108 (a), (b): `link` false (the scan strip and list) is the same price as plain text: no <a>, name, Tab stop or open_in_new; "No Price Info" is muted with and without a product', () => {
    setup({ readAt: now, doc: { ...DOC, p: { ...DOC.p, 'OGN-013': { id: 900013 } } } });
    const f = TestBed.createComponent(Host);
    f.componentInstance.link.set(false);
    for (const [pid, text, muted] of [['OGN-099a', '$2.35', false], ['OGN-013', 'No Price Info', true], ['OGN-404', 'No Price Info', true]] as const) {
      f.componentInstance.pid.set(pid);
      f.detectChanges();
      const host = f.nativeElement.querySelector('app-card-price') as HTMLElement;
      const chip = host.querySelector('.chip')!;
      expect(host.querySelector('a, button, [tabindex], [aria-label]'), pid).toBeNull();
      expect(chip.classList.contains('chip--action'), pid).toBe(false);
      expect(chip.classList.contains('chip--muted'), pid).toBe(muted);
      expect(chip.querySelectorAll('app-icon'), pid).toHaveLength(1); // the leading one
      expect(chip.querySelector('app-icon.lead'), pid).not.toBeNull();
      expect(chip.lastChild!.textContent, pid).toBe(text);
    }
  });

  it('PRICE-060 / PRICE-031 / AC 10: the chip follows the printing and the mark shown ($0.40 plain, $1.10 FOIL)', async () => {
    setup({ readAt: now, doc: DOC });
    const f = TestBed.createComponent(Host);
    f.componentInstance.pid.set('OGN-012');
    f.detectChanges();
    expect(f.nativeElement.querySelector('app-card-price a').textContent).toContain('$0.40');
    f.componentInstance.mark.set('f');
    f.detectChanges();
    expect(f.nativeElement.querySelector('app-card-price a').textContent).toContain('$1.10');
  });

  it('PRICE-072 / AC 32: a newer document read updates a visible chip without a reload', async () => {
    read.mockResolvedValue({ ...DOC, p: { ...DOC.p, 'OGN-012': { id: 900012, n: 0.55, f: 1.1 } } });
    const p = setup({ readAt: now, doc: DOC });
    const f = TestBed.createComponent(Host);
    f.componentInstance.pid.set('OGN-012');
    f.detectChanges();
    const chip = f.nativeElement.querySelector('app-card-price a') as HTMLElement;
    expect(chip.textContent).toContain('$0.40');
    now += 25 * HOUR;
    p.want();
    await p.settled();
    f.detectChanges();
    expect(f.nativeElement.querySelector('app-card-price a')).toBe(chip);
    expect(chip.textContent).toContain('$0.55');
  });

  it('PRICE-040 / PRICE-042 / AC 12, AC 29: a printing not in the document reads "No Price Info", not a link, not focusable', () => {
    setup({ readAt: now, doc: DOC });
    const f = TestBed.createComponent(Host);
    f.componentInstance.pid.set('UNL-T01');
    f.detectChanges();
    const chip = f.nativeElement.querySelector('app-card-price') as HTMLElement;
    expect(chip.textContent?.trim()).toBe('No Price Info');
    expect(chip.querySelector('a, button, [tabindex]')).toBeNull();
  });

  it('PRICE-090 / AC 21: the page foot reads the date line and the notice while prices show', () => {
    setup({ readAt: now, doc: DOC });
    const f = TestBed.createComponent(Host);
    f.detectChanges();
    const lines = [...f.nativeElement.querySelectorAll('app-price-attribution p')].map((p) => (p as HTMLElement).textContent?.trim());
    expect(lines).toEqual(['Prices from TCGplayer, updated Dec 14, 2026', 'This product uses TCGplayer data but is not endorsed or certified by TCGplayer.']);
  });

  it('PRICE-081 / AC 19, AC 21: switch off, no chip, no link and no attribution line', () => {
    signedIn.set(true);
    showPrices.set(false);
    setup({ readAt: now, doc: DOC });
    const f = TestBed.createComponent(Host);
    f.detectChanges();
    expect(f.nativeElement.querySelector('app-price-chip')).toBeNull();
    expect(f.nativeElement.querySelector('a')).toBeNull();
    expect(f.nativeElement.querySelector('app-price-attribution p')).toBeNull();
    expect(getComputedStyle(f.nativeElement.querySelector('app-card-price')).display).toBe('none');
  });
});
