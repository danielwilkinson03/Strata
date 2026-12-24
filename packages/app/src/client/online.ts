import type { RoomError, Summary, Update } from '@strata/match';
import type { Client, ClientError, Reply } from './client.ts';

const RETRIES = 4;
const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));

interface Wire {
  at?: number;
  update?: Update | null;
  error?: RoomError;
}

/** Talks to the game server. `token` gives the current sign-in token. */
export function onlineClient(server: string, token: () => Promise<string>): Client {
  /** The newest state seen of each match, so a slow reply never puts an old turn back on screen. */
  const newest = new Map<string, number>();
  const fresh = (id: string, at: number): boolean => {
    if (at < (newest.get(id) ?? 0)) return false;
    newest.set(id, at);
    return true;
  };
  const listeners = new Map<string, (update: Update) => void>();

  /** Repeats a request if the connection drops. Each action has its own id, so repeating it is harmless. */
  async function ask(
    path: string,
    body?: unknown,
    retries = RETRIES,
  ): Promise<{ status: number; data: Wire & { matches?: Summary[] } }> {
    for (let attempt = 0; ; attempt++) {
      try {
        const response = await fetch(`${server}/api${path}`, {
          method: body === undefined ? 'GET' : 'POST',
          headers: { Authorization: `Bearer ${await token()}`, 'Content-Type': 'application/json' },
          ...(body === undefined ? {} : { body: JSON.stringify(body) }),
          signal: AbortSignal.timeout(15_000),
        });
        if (response.status >= 500 && attempt < retries) throw new Error('Server is busy');
        return { status: response.status, data: await response.json() };
      } catch (error) {
        if (attempt >= retries) throw error;
        await pause(400 * 2 ** attempt);
      }
    }
  }

  async function send(path: string, body?: unknown, retries?: number): Promise<Reply> {
    try {
      const { data } = await ask(path, body, retries);
      const update = data.update ?? undefined;
      if (update && fresh(update.id, data.at ?? 0)) listeners.get(update.id)?.(update);
      if (data.error || !update)
        return { ok: false, error: data.error ?? 'server-error', ...(update ? { update } : {}) };
      return { ok: true, update };
    } catch {
      return { ok: false, error: 'offline' satisfies ClientError };
    }
  }

  return {
    list: async () => (await ask('/matches')).data.matches ?? [],
    // Never repeated automatically: a second "create" would make a second match.
    create: (options) => send('/matches', options, 0),
    join: (id, options) => send(`/matches/${id}/join`, options),
    start: (id) => send(`/matches/${id}/start`, {}),
    act: (id, turn, action) => send(`/matches/${id}/act`, { id: crypto.randomUUID(), turn, action }),
    watch(id, on, onConnection) {
      let socket: WebSocket | null = null;
      let stopped = false;
      let wait = 500;
      let timer: ReturnType<typeof setTimeout> | undefined;
      newest.delete(id);
      listeners.set(id, on);
      const connect = async () => {
        clearTimeout(timer);
        if (stopped || (socket && socket.readyState <= WebSocket.OPEN)) return;
        try {
          const url = `${server.replace(/^http/, 'ws')}/api/matches/${id}/live`;
          const pass = await token();
          if (stopped) return;
          const ws = new WebSocket(url, ['strata', pass]);
          socket = ws;
          ws.onopen = () => {
            wait = 500;
            onConnection(true);
          };
          ws.onmessage = (e) => {
            const { at, update } = JSON.parse(e.data as string) as { at: number; update: Update };
            if (fresh(id, at)) on(update);
          };
          ws.onclose = () => {
            // An old connection closing late must not disturb the one that replaced it.
            if (socket === ws) retry();
          };
        } catch {
          retry();
        }
      };
      const retry = () => {
        if (stopped) return;
        socket = null;
        onConnection(false);
        clearTimeout(timer);
        timer = setTimeout(connect, wait);
        wait = Math.min(wait * 2, 15_000);
      };
      // Phones drop connections in the background, so check again the moment the app is reopened.
      const wake = () => {
        if (document.visibilityState !== 'visible') return;
        wait = 500;
        void connect();
        void send(`/matches/${id}`);
      };
      document.addEventListener('visibilitychange', wake);
      void send(`/matches/${id}`);
      void connect();
      return () => {
        stopped = true;
        clearTimeout(timer);
        listeners.delete(id);
        document.removeEventListener('visibilitychange', wake);
        socket?.close();
      };
    },
  };
}
