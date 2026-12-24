/**
 * Where a match is kept. The server uses its database; tests and practice matches use simpler ones. Every
 * method finishes at once, and `atomically` saves everything inside it or nothing at all.
 */
export interface Store {
  atomically<T>(work: () => T): T;
  read(key: 'meta' | 'state'): string | null;
  write(key: 'meta' | 'state', value: string): void;
  hasAction(seat: number, id: string): boolean;
  addAction(seat: number, id: string, turn: number, at: number, action: string): void;
  /** How many of this player's actions were accepted this turn. */
  countActions(seat: number, turn: number): number;
  /** Keeps a copy of the match as each turn begins, so a damaged match can be put back. */
  addSnapshot(turn: number, state: string): void;
}

export const SNAPSHOTS_KEPT = 5;

export class MemoryStore implements Store {
  data = new Map<string, string>();
  /** The turn each action was for. */
  actions = new Map<string, number>();
  snapshots = new Map<number, string>();
  /** Tests set this to make the next save fail part-way through. */
  failNextWrite = false;

  atomically<T>(work: () => T): T {
    const before = [new Map(this.data), new Map(this.actions), new Map(this.snapshots)] as const;
    try {
      return work();
    } catch (error) {
      [this.data, this.actions, this.snapshots] = before;
      throw error;
    }
  }
  read(key: string): string | null {
    return this.data.get(key) ?? null;
  }
  write(key: string, value: string): void {
    if (this.failNextWrite) {
      this.failNextWrite = false;
      throw new Error('Simulated crash while saving');
    }
    this.data.set(key, value);
  }
  hasAction(seat: number, id: string): boolean {
    return this.actions.has(`${seat}:${id}`);
  }
  addAction(seat: number, id: string, turn: number): void {
    this.actions.set(`${seat}:${id}`, turn);
  }
  countActions(seat: number, turn: number): number {
    return [...this.actions].filter(([key, at]) => at === turn && key.startsWith(`${seat}:`)).length;
  }
  addSnapshot(turn: number, state: string): void {
    this.snapshots.set(turn, state);
    this.snapshots.delete(turn - SNAPSHOTS_KEPT);
  }
}
