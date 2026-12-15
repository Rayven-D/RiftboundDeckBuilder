/**
 * SPEC-020 SCAN-024, SCAN-031, SCAN-032 (H-1229): which reads one tick makes, on the two workers. A typed port of the
 * spike's `planJobs`. Pure (counters only), so the rotation is a unit test.
 *
 * Per tick, worker A reads the preferred orientation (the read in progress, else the one that last locked): the tight
 * crop where the code was last found, else the whole band, in the binarisation that last found the code there (else
 * 'adapt' and 'otsu' in turn). Worker B takes a rotating second job: the band behind a tight read, the upright band in
 * the other binarisations, the turned Battlefield bands; and once a sharp card has been in view 1.2 s without a lock,
 * the name area on 2 ticks in 3. `scanning` false gives worker A's job only. Since 0.3.0 (H-1561) the loop passes
 * "reads count" (scanning, or a card swapped in during the pause: both workers, SCAN-112) and starts no read at all
 * while a card is held (SCAN-110); in the rest it runs one job of the plan at a time (SCAN-113).
 *
 * 0.3.1 (H-1564, SCAN-022: "2 of 3" needs two filters; Open question 34 (d)): in the rest the plan is one job, in turns
 * of three: worker A's job, then the same orientation's band in the **other filter** than A's, then worker B's rotating
 * job. So the card in view is read in both filters in every 3 rest reads (about 3 s at 1 read a second).
 */
import { SCAN_TUNING } from './scan-tuning';
import { ORIENTATION_ORDER, type Binarisation, type Orientation, type Tracked } from './scan-geometry';

export type Job =
  | { readonly kind: 'tight'; readonly o: Orientation }
  | { readonly kind: 'band'; readonly o: Orientation; readonly bin: Binarisation }
  | { readonly kind: 'name'; readonly bin: Binarisation };

/** The two binarisations that take turns (spike round 6). */
export const BINS: readonly Binarisation[] = ['adapt', 'otsu'];

export interface PlanInput {
  readonly pref: Orientation;
  /** Both workers' jobs (reads count: scanning, or a swap in the pause); false: worker A's only. */
  readonly scanning: boolean;
  readonly nameDue: boolean;
  readonly tracked: Partial<Record<Orientation, Tracked>>;
  readonly bandBin: Partial<Record<Orientation, Binarisation>>;
  /** SCAN-113 (c): resting, one read at a time; the plan is one job, the filters taking turns (SCAN-022, 0.3.1). */
  readonly rest?: boolean;
}

/** SCAN-022 (0.3.1): a binarisation of the other filter (`otsu` and `flip` are one filter). */
export function otherFilter(bin: Binarisation): Binarisation {
  return bin === 'adapt' ? 'otsu' : 'adapt';
}

export class JobPlanner {
  private nameTurn = 0;
  private cyclePick = 0;
  private binTurn = 0;
  private nameBinTurn = 0;
  private readonly otherTurn: Partial<Record<Orientation, number>> = {};
  private restTurn = 0;
  /** The bin of the rest's last A job; the next rest read is the other filter's. */
  private restBin: Binarisation = 'adapt';

  /** Up to two jobs (one during the pause); the caller runs as many as it has free workers. */
  plan(i: PlanInput): Job[] {
    if (i.rest) return [this.restJob(i)];
    const jobs: Job[] = [];
    const tr = i.tracked[i.pref];
    const useTight = !!tr && tr.misses < SCAN_TUNING.tightMissLimit;
    const bin = i.bandBin[i.pref] ?? BINS[this.binTurn++ % BINS.length];
    jobs.push(useTight ? { kind: 'tight', o: i.pref } : { kind: 'band', o: i.pref, bin });
    if (!i.scanning) return jobs;
    // RJ (round 6): "it's not falling back to names". The trigger is time without a lock (SCAN-024); every third tick
    // keeps the other code reads (Battlefields) going.
    if (i.nameDue && this.nameTurn++ % 3 !== 2) {
      jobs.push({ kind: 'name', bin: BINS[this.nameBinTurn++ % BINS.length] });
      return jobs;
    }
    const cycle: Job[] = [];
    if (useTight) cycle.push({ kind: 'band', o: i.pref, bin });
    if (i.pref === 'up') for (const b of ['adapt', 'otsu', 'flip'] as const) if (b !== bin) cycle.push({ kind: 'band', o: 'up', bin: b });
    for (const o of ORIENTATION_ORDER) if (o !== i.pref) cycle.push({ kind: 'band', o, bin: i.bandBin[o] ?? this.nextBin(o) });
    const pick = cycle[this.cyclePick++ % cycle.length];
    // Each other orientation's binarisations take turns on its own count (a shared count, with a cycle of even length,
    // always gave the same orientation the same one: a Battlefield turned clockwise was never read with Otsu).
    if (pick.kind === 'band' && pick.o !== i.pref && !i.bandBin[pick.o]) this.otherTurn[pick.o] = (this.otherTurn[pick.o] ?? 0) + 1;
    jobs.push(pick);
    return jobs;
  }

  /** The rest's one job (see the file comment): A's job, the other filter's band, B's job, in turn. */
  private restJob(i: PlanInput): Job {
    const turn = this.restTurn++ % 3;
    if (turn === 1) return { kind: 'band', o: i.pref, bin: otherFilter(this.restBin) };
    const [a, b] = this.plan({ ...i, rest: false, scanning: turn === 2 && i.scanning });
    if (turn === 2) return b ?? a;
    this.restBin = a.kind === 'tight' ? i.tracked[a.o]!.bin : a.kind === 'band' ? a.bin : 'adapt';
    return a;
  }

  private nextBin(o: Orientation): Binarisation {
    return BINS[(this.otherTurn[o] ?? 0) % BINS.length];
  }
}
