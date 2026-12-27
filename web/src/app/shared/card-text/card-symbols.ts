import { InjectionToken, type Signal, inject, signal } from '@angular/core';
import type { EnergyCircle } from './energy-circle';
import type { SymbolArt, SymbolName } from './symbol-art.types';
import { RIOT_SYMBOLS_ON } from './symbol-switch';

/** The switch as a token, so tests can run both ways. */
export const RIOT_SYMBOLS = new InjectionToken<boolean>('RIOT_SYMBOLS', { providedIn: 'root', factory: () => RIOT_SYMBOLS_ON });

/** Everything needed to draw a symbol. */
export interface CardSymbolSet {
  art: SymbolArt;
  energy: (n: number) => EnergyCircle;
}

export const SYMBOL_NAMES: readonly SymbolName[] = [
  'fury', 'calm', 'mind', 'body', 'chaos', 'order', 'any', 'legend', 'champion', 'unit', 'spell', 'gear', 'rune', 'battlefield', 'might', 'exhaust',
];

/** SYM-031: all or nothing. An art file with a missing or empty symbol counts as no art. */
export function isCompleteArt(art: Partial<SymbolArt>): art is SymbolArt {
  return SYMBOL_NAMES.every((name) => {
    const symbol = art[name];
    const paths = symbol && ('mark' in symbol ? symbol.mark : symbol.paths);
    return !!paths?.length && paths.every((p) => p.d.trim() !== '');
  });
}

/**
 * The symbols, or null: switched off, still loading, or not complete. Every place that shows a symbol reads this and
 * shows today's look for null. The art and the energy digits load on first use, in chunks of their own.
 */
export const CARD_SYMBOLS = new InjectionToken<Signal<CardSymbolSet | null>>('CARD_SYMBOLS', {
  providedIn: 'root',
  factory: () => {
    const set = signal<CardSymbolSet | null>(null);
    if (inject(RIOT_SYMBOLS)) {
      Promise.all([import('./symbol-art'), import('./energy-circle')])
        .then(([{ SYMBOL_ART }, { energyCircle }]) => {
          if (isCompleteArt(SYMBOL_ART)) set.set({ art: SYMBOL_ART, energy: energyCircle });
        })
        .catch(() => undefined);
    }
    return set.asReadonly();
  },
});
