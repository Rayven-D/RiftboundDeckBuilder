/**
 * SPEC-020 SCAN-031, SCAN-155 (H-1600): which reads are made, in which order. Pure (counters only), so the order is a unit
 * test. The loop takes the next reads for its free workers (one at a time in the rest, SCAN-113, and for a held card's check,
 * SCAN-150). Every read is of the whole code band or name area of one direction.
 */
import { ORIENTATION_ORDER, type Binarisation, type Orientation } from './scan-geometry';

/** Where something else than expected was last read: its direction and the filter that found it. */
export interface Seen {
  readonly o: Orientation;
  readonly bin: Binarisation;
}

export interface Job {
  readonly kind: 'band' | 'name';
  readonly o: Orientation;
  readonly bin: Binarisation;
}

const other = (bin: Binarisation): Binarisation => (bin === 'adapt' ? 'otsu' : 'adapt');

/** A direction that gave a code or name: its name and its code in both filters, `first` before the other (SCAN-022, SCAN-025). */
const knownJobs = (o: Orientation, first: Binarisation): Job[] => [
  { kind: 'name', o, bin: 'adapt' },
  { kind: 'band', o, bin: first },
  { kind: 'band', o, bin: other(first) },
  { kind: 'name', o, bin: 'otsu' },
];

/**
 * Nothing read yet: every direction's code in the better filter first, then the names and the other filter. The likely
 * direction's code is every third read: in the rest (one a second) a card that gets readable must not wait long for it.
 */
function unknownJobs(pref: Orientation): Job[] {
  const [a, b, c] = [pref, ...ORIENTATION_ORDER.filter((o) => o !== pref)];
  return [
    { kind: 'band', o: a, bin: 'adapt' },
    { kind: 'band', o: b, bin: 'adapt' },
    { kind: 'band', o: c, bin: 'adapt' },
    { kind: 'band', o: a, bin: 'otsu' },
    { kind: 'name', o: a, bin: 'adapt' },
    { kind: 'name', o: b, bin: 'adapt' },
    { kind: 'band', o: a, bin: 'adapt' },
    { kind: 'name', o: c, bin: 'adapt' },
    { kind: 'band', o: b, bin: 'otsu' },
    { kind: 'band', o: a, bin: 'flip' },
    { kind: 'band', o: c, bin: 'otsu' },
    // Some names only the other filter reads.
    { kind: 'name', o: a, bin: 'otsu' },
    { kind: 'band', o: a, bin: 'adapt' },
    { kind: 'name', o: b, bin: 'otsu' },
    { kind: 'name', o: c, bin: 'otsu' },
  ];
}

const same = (a: Job, b: Job) => a.kind === b.kind && a.o === b.o && a.bin === b.bin;

export class JobPlanner {
  private step = 0;
  private knownStep = 0;
  private knownFor: Orientation | null = null;
  /** SCAN-150: the held card's checks: their turn, the reads that found it, the step and cause of the search for another card. */
  private turn = 0;
  private good: Partial<Record<Job['kind'], Job>> = {};
  /** The same of the card held before another was seen, should it come back. */
  private before: Partial<Record<Job['kind'], Job>> = {};
  private searchStep = 0;
  private searchFor: string | null = null;

  /** Another card: the directions are tried from the start. `read`: how the code of a card just added was read (its checks go on so). */
  reset(read: Job | null = null): void {
    this.step = 0;
    this.knownStep = 0;
    this.knownFor = null;
    this.before = { ...this.before, ...this.good };
    this.good = {};
    if (read) {
      this.good = { [read.kind]: read };
      this.before = {};
    }
  }

  /** SCAN-111: the held card came back (a hand passed): it is checked as before. */
  back(): void {
    this.reset();
    this.good = this.before;
  }

  /** The next `n` reads of a card not locked yet. `pref` is tried first; `seen`: where something was read. */
  next(n: number, pref: Orientation, seen: Seen | null): Job[] {
    if (seen && seen.o !== this.knownFor) {
      this.knownFor = seen.o;
      this.knownStep = 0;
    }
    // Two agreeing reads lock only with different filters (SCAN-022). `seen` may be a misread: the other directions follow.
    const list = [...(seen ? knownJobs(seen.o, other(seen.bin)) : []), ...unknownJobs(pref)];
    return Array.from({ length: n }, () => list[(seen ? this.knownStep++ : this.step++) % list.length]);
  }

  /** SCAN-150: this check found the held card: its next ones read it the same way. */
  found(job: Job): void {
    this.good[job.kind] = job;
  }

  /**
   * SCAN-150: a held card's check, one read: its name and its code in turn. `doubts`: so many in a row did not find it: the
   * other of the two, then everything in turn. `seen`: another code or name was read there: its name, then the same read again
   * (SCAN-151 (b) wants a sure code twice in a row).
   */
  check(o: Orientation, seen: Seen | null, doubts: number): Job {
    if (!doubts) return this.heldJob(this.turn++ % 2 ? 'band' : 'name', o);
    const cause = seen && `${seen.o} ${seen.bin}`;
    if (doubts === 1 || cause !== this.searchFor) this.searchStep = 0;
    this.searchFor = cause;
    const first = this.heldJob(this.turn % 2 ? 'band' : 'name', o);
    const list = seen ? [...knownJobs(seen.o, seen.bin), ...unknownJobs(o)] : [first, ...unknownJobs(o).filter((j) => !same(j, first))];
    return list[this.searchStep++ % list.length];
  }

  private heldJob(kind: Job['kind'], o: Orientation): Job {
    return this.good[kind] ?? { kind, o, bin: 'adapt' };
  }
}
