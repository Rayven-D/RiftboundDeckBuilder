/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { TRADE_BANNER_TEXT } from '../../shared/trades/trade-banner-text';
import { TRADE_TEXT } from '../../shared/trades/trade-screen';

const importsOf = (file: string): string[] =>
  [...readFileSync(resolve('src/app', file), 'utf8').matchAll(/^(?:import|export)\b[^;]*?from '([^']+)'/gm)].map((m) => m[1]);

describe('H-1771: the trades banner keeps the trade code out of the first download', () => {
  it('the banner (app shell) imports only Angular, rxjs, the icon and its own words', () => {
    expect(importsOf('core/trades/trade-banner.ts').filter((p) => p.startsWith('.') || p.startsWith('@shared'))).toEqual([
      '../../shared/icon',
      '../../shared/trades/trade-banner-text',
    ]);
    expect(importsOf('shared/trades/trade-banner-text.ts')).toEqual([]);
  });

  it('TRADE-110a: its words are the ones the trade screens use', () => {
    expect(TRADE_TEXT).toMatchObject(TRADE_BANNER_TEXT);
    expect(TRADE_BANNER_TEXT).toEqual({ viewTrades: 'View trades', dismiss: 'Dismiss' });
  });
});
