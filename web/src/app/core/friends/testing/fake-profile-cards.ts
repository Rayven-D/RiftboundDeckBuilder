import type { ProfileCard, ProfileCardsRemote } from '../../../shared/friends/profile-cards';

/** H-1892 tests: an in-memory `ProfileCardsRemote` that acts like the rules allow it. Replace `onRead` / `onWrite` to fail or wait. */
export class FakeProfileCardsRemote implements ProfileCardsRemote {
  /** The stored document per uid. */
  readonly docs = new Map<string, unknown>();
  readonly reads: string[] = [];
  readonly writes: { uid: string; cards: ProfileCard[] }[] = [];
  onRead: () => Promise<void> = async () => undefined;
  onWrite: () => Promise<void> = async () => undefined;

  seed(uid: string, cards: ProfileCard[]): this {
    this.docs.set(uid, { schemaVersion: 1, cards });
    return this;
  }

  async read(uid: string): Promise<unknown> {
    this.reads.push(uid);
    await this.onRead();
    return this.docs.get(uid) ?? null;
  }

  async write(uid: string, cards: readonly ProfileCard[]): Promise<void> {
    this.writes.push({ uid, cards: [...cards] });
    await this.onWrite();
    this.seed(uid, [...cards]);
  }
}
