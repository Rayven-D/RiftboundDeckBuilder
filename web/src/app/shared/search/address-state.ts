import { Location } from '@angular/common';
import { DestroyRef, type Signal, type WritableSignal, inject, linkedSignal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { addressSettled } from '../address-settled';

/** How a list's search, filters and sort read from and write to the query string. */
export interface AddressCodec<T> {
  /** Every key the list owns; the others (`in`, …) are left alone. */
  readonly keys: readonly string[];
  /** `get` gives the decoded value of a key, or null. Unknown values read as the default. */
  parse(get: (key: string) => string | null): T;
  /** The keys to write, defaults left out. */
  params(value: T): readonly (readonly [string, string])[];
}

/** The address with a list's own keys replaced, the other keys kept and first. Pure. */
export function withQuery(address: string, keys: readonly string[], params: readonly (readonly [string, string])[]): string {
  const at = address.indexOf('?');
  const path = at < 0 ? address : address.slice(0, at);
  const query = new URLSearchParams(at < 0 ? '' : address.slice(at + 1));
  for (const k of keys) query.delete(k);
  for (const [k, v] of params) query.set(k, v);
  // SEARCH-070: the commas between values stay readable; a comma inside a value is encoded twice, so it is not touched.
  const text = query.toString().replace(/\+/g, '%20').replace(/%2C/g, ',');
  return text ? `${path}?${text}` : path;
}

/**
 * SPEC-018 FRND-058 (b): a list's search, filters and sort kept in the address only (nothing saved, nothing remembered),
 * so Back, a reload and a copied link keep them. It is read again whenever the router reports an address, and when
 * `owner` (the friend) changes, so another friend starts fresh. Changes are written with `Location.replaceState`, as on
 * your own pages: no history entry and no route transition per keystroke. Create it in an injection context.
 */
export class AddressState<T extends object> {
  private readonly location = inject(Location);
  private readonly router = inject(Router);
  private readonly routed = toSignal(inject(ActivatedRoute).queryParamMap);
  private readonly state: WritableSignal<T>;
  private destroyed = false;

  constructor(
    owner: Signal<unknown>,
    private readonly codec: AddressCodec<T>,
  ) {
    inject(DestroyRef).onDestroy(() => (this.destroyed = true));
    this.state = linkedSignal({
      // Both are read for their change only: `replaceState` never reaches the router, so the address itself is the truth.
      source: () => ({ owner: owner(), routed: this.routed() }),
      computation: () => this.read(),
      // Closing a dialog makes the router report the address again: the same query must not rebuild the list.
      equal: (a, b) => JSON.stringify(a) === JSON.stringify(b),
    });
  }

  /** The query as it is now. */
  value(): T {
    return this.state();
  }

  update(patch: Partial<T>): void {
    const next = { ...this.state(), ...patch };
    this.state.set(next);
    const to = withQuery(this.location.path(), this.codec.keys, this.codec.params(next));
    if (to === this.location.path()) return;
    const [path, query = ''] = to.split('?');
    this.location.replaceState(path, query);
  }

  /** The current address with one other key set or removed (a place, COPY-075), this list's keys kept. */
  path(key: string, value: string | null): string {
    return withQuery(this.location.path(), [key], value === null ? [] : [[key, value]]);
  }

  /** H-1822: a change that comes from a closing dialog waits until its history entry is gone (H-2177: and the router done), or it is lost. */
  async afterDialog(change: () => void): Promise<void> {
    await addressSettled(this.router);
    if (!this.destroyed) change();
  }

  private read(): T {
    const address = this.location.path();
    const at = address.indexOf('?');
    const query = new URLSearchParams(at < 0 ? '' : address.slice(at + 1));
    return this.codec.parse((k) => query.get(k));
  }
}
