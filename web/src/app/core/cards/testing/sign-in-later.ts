import type { Provider, WritableSignal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { SNAPSHOT, listDoc } from '../../../shared/cards/testing/stand-in-fixtures';
import { PRICE_ENV } from '../../prices/price-notice';
import { STAND_IN_READER } from '../../prices/stand-in-reader';
import type { GateState } from '../../../shared/sync/gate';
import { SignInGate } from '../../sync/sign-in-gate';
import { SyncService } from '../../sync/sync.service';
import { CardData } from '../card-data';
import { provideCardSnapshot } from './card-snapshot';

/**
 * Test helper (H-1826): the real `CardData` and sign-in gate in a new browser: signed out (or `from`, H-1828), no list held. `signIn()` opens
 * the gate; the list is then read (invented prices, the committed card data). Put the providers after a page's own fakes.
 */
export function signInLater(from: GateState = 'signed-out'): { providers: Provider[]; signIn: () => void; reads: () => number } {
  let reads = 0;
  const kept = new Map<string, string>();
  const read = async (): Promise<unknown> => {
    reads++;
    return listDoc();
  };
  return {
    providers: [
      { provide: CardData, useClass: CardData },
      {
        provide: SignInGate,
        useFactory: () => {
          const gate = new SignInGate();
          gate.set(from);
          return gate;
        },
      },
      provideCardSnapshot(async () => SNAPSHOT),
      { provide: STAND_IN_READER, useValue: read },
      { provide: PRICE_ENV, useValue: { now: () => Date.now(), storage: { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) } } },
    ],
    signIn: () => {
      (TestBed.inject(SyncService).signedIn as unknown as WritableSignal<boolean>).set(true);
      TestBed.inject(SignInGate).set('open');
    },
    reads: () => reads,
  };
}
