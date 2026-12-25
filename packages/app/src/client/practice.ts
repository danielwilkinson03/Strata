/**
 * Practice matches against bots, kept on this phone. This is only for trying the game out: it runs the
 * same match code as the server, but on the player's own device, so it must never be used for real matches.
 */
import { type Rng, secureRng, seededRng } from '@strata/engine';
import { Room, type RoomResult, type Store, type Update } from '@strata/match';
import type { Client, Reply } from './client.ts';

const PREFIX = 'strata.practice.';
const ME = 'me';
const ID = 'practice';

class PhoneStore implements Store {
  private pending: Map<string, string> | null = null;
  atomically<T>(work: () => T): T {
    this.pending = new Map();
    try {
      const result = work();
      // One entry holds everything, so it is saved whole or not at all.
      const all = { meta: this.read('meta'), state: this.read('state') };
      localStorage.setItem(PREFIX + ID, JSON.stringify(all));
      return result;
    } finally {
      this.pending = null;
    }
  }
  read(key: 'meta' | 'state'): string | null {
    const waiting = this.pending?.get(key);
    if (waiting !== undefined) return waiting;
    const all = localStorage.getItem(PREFIX + ID);
    return all ? ((JSON.parse(all) as Record<string, string | null>)[key] ?? null) : null;
  }
  write(key: string, value: string): void {
    this.pending!.set(key, value);
  }
  // Requests cannot be repeated by a bad connection here, so there is nothing to remember.
  hasAction(): boolean {
    return false;
  }
  addAction(): void {}
  countActions(): number {
    return 0;
  }
  addSnapshot(): void {}
}

export function practiceClient(seed: number | null): Client {
  const rng: Rng = seed === null ? secureRng() : seededRng(seed);
  let room = new Room(new PhoneStore(), rng, () => Date.now(), null);
  let listener: ((update: Update) => void) | null = null;
  const reply = (result: RoomResult): Reply => {
    const update = room.updateFor(ME);
    if (update) listener?.(update);
    if (!result.ok) return { ok: false, error: result.error, ...(update ? { update } : {}) };
    return update ? { ok: true, update } : { ok: false, error: 'not-found' };
  };
  return {
    async list() {
      const summary = room.summaryFor(ME);
      return summary ? [summary] : [];
    },
    async create({ name, speed, civ, ruler, world, bots, wins, disasters, rules }) {
      localStorage.removeItem(PREFIX + ID);
      room = new Room(new PhoneStore(), rng, () => Date.now(), null);
      return reply(
        room.create(ID, { uid: ME, name, civ, ruler }, speed, world, bots, wins, disasters, rules),
      );
    },
    async join() {
      return { ok: false, error: 'not-found' };
    },
    async start() {
      return reply(room.start(ME));
    },
    async act(_id, turn, action) {
      const result = room.act(ME, { id: crypto.randomUUID(), turn, action });
      room.advance();
      return reply(result);
    },
    watch(_id, on, onConnection) {
      listener = on;
      onConnection(true);
      room.advance();
      const update = room.updateFor(ME);
      if (update) on(update);
      return () => {
        listener = null;
      };
    },
  };
}
