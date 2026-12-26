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

/** H-1753: after this many name reads in a row, a change from one found direction to another starts with the new one's code. */
const NAMES_IN_A_ROW = 2;

export class JobPlanner {
  private step = 0;
  private knownStep = 0;
  private knownFor: Orientation | null = null;
  /** H-1920: the filter that found something in `knownFor` first: its order stays while the reads there go on. */
  private knownBin: Binarisation = 'adapt';
  /** H-1753: the name reads handed out since the last code read. */
  private names = 0;
  /** SCAN-150: the reads that last found the last card: its checks read it the same way. */
  private good: Partial<Record<Job['kind'], Job>> = {};

  /** Another card may lie there: the directions are tried from the start. */
  reset(): void {
    this.step = 0;
    this.knownStep = 0;
    this.knownFor = null;
    this.names = 0;
  }

  /** A card was added; `read`: how its code was read. */
  added(read: Job | null): void {
    this.reset();
    this.good = read ? { [read.kind]: read } : {};
  }

  /** The next `n` reads of a card not locked yet. `pref` is tried first; `seen`: where something was read. */
  next(n: number, pref: Orientation, seen: Seen | null): Job[] {
    if (seen && seen.o !== this.knownFor) {
      // H-1753 (SCAN-031): names found in two directions in turn started each direction with its name again and again, so no code
      // was ever read there: its code comes first then.
      this.knownStep = this.knownFor !== null && this.names >= NAMES_IN_A_ROW ? 1 : 0;
      this.knownFor = seen.o;
      this.knownBin = seen.bin;
    }
    // Two agreeing reads lock only with different filters (SCAN-022). `seen` may be a misread: the other directions follow.
    // H-1920: `seen.bin` changes with every read; an order that followed it read one filter twice and left the other one out.
    const list = [...(seen ? knownJobs(seen.o, other(this.knownBin)) : []), ...unknownJobs(pref)];
    return Array.from({ length: n }, () => {
      const job = list[(seen ? this.knownStep++ : this.step++) % list.length];
      this.names = job.kind === 'name' ? this.names + 1 : 0;
      return job;
    });
  }

  /** SCAN-150: this read found the last card. */
  found(job: Job): void {
    this.good[job.kind] = job;
  }

  /** SCAN-150: a held card's check, one read. */
  check(kind: Job['kind'], o: Orientation): Job {
    return this.good[kind] ?? { kind, o, bin: 'adapt' };
  }
}
