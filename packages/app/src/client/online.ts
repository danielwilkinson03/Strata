import type { ChatNews, Update } from '@strata/match';
import type { Answer, ClientError, OnlineClient, Reply } from './client.ts';

const RETRIES = 4;
const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));

interface Wire {
  at?: number;
  update?: Update | null;
  error?: ClientError;
}

/** Refusals that stay the same however often the app asks. */
const FINAL: ClientError[] = ['sign-in-needed', 'not-invited', 'update-needed', 'not-found'];

/** Talks to the game server. `token` gives the current sign-in token, and `rules` this app's version. */
export function onlineClient(server: string, rules: string, token: () => Promise<string>): OnlineClient {
  const address = (path: string) => `${server}/api${path}?rules=${rules}`;
  /** The newest state seen of each match, so a slow reply never puts an old turn back on screen. */
  const newest = new Map<string, number>();
  const fresh = (id: string, at: number): boolean => {
    if (at < (newest.get(id) ?? 0)) return false;
    newest.set(id, at);
    return true;
  };
  const listeners = new Map<string, (update: Update) => void>();

  /** Repeats a request if the connection drops. Each action has its own id, so repeating it is harmless. */
  async function ask(path: string, body?: unknown, retries = RETRIES): Promise<Wire> {
    for (let attempt = 0; ; attempt++) {
      try {
        const response = await fetch(address(path), {
          method: body === undefined ? 'GET' : 'POST',
          headers: { Authorization: `Bearer ${await token()}`, 'Content-Type': 'application/json' },
          ...(body === undefined ? {} : { body: JSON.stringify(body) }),
          signal: AbortSignal.timeout(15_000),
        });
        if (response.status >= 500 && attempt < retries) throw new Error('Server is busy');
        return (await response.json()) as Wire;
      } catch (error) {
        if (attempt >= retries) throw error;
        await pause(400 * 2 ** attempt);
      }
    }
  }

  async function send(path: string, body?: unknown, retries?: number): Promise<Reply> {
    try {
      const data = await ask(path, body, retries);
      const update = data.update ?? undefined;
      if (update && fresh(update.id, data.at ?? 0)) listeners.get(update.id)?.(update);
      if (data.error || !update)
        return { ok: false, error: data.error ?? 'server-error', ...(update ? { update } : {}) };
      return { ok: true, update };
    } catch {
      return { ok: false, error: 'offline' satisfies ClientError };
    }
  }

  /** For requests whose answer is not a match. */
  async function get<T extends object>(path: string, body?: unknown): Promise<Answer<T>> {
    try {
      const data = await ask(path, body);
      return data.error ? { ok: false, error: data.error } : { ...(data as T), ok: true };
    } catch {
      return { ok: false, error: 'offline' };
    }
  }
  const overview: OnlineClient['overview'] = () => get('/matches');

  return {
    overview,
    list: async () => {
      const reply = await overview();
      return reply.ok ? reply.matches : [];
    },
    leave: (id) => get(`/matches/${id}/leave`, {}),
    night: (id, change) => send(`/matches/${id}/night`, { id: crypto.randomUUID(), change }),
    holiday: (holiday) => get('/holiday', { holiday }),
    alerts: (change) => get('/alerts', change),
    fame: () => get('/fame'),
    widget: (forget) => get('/widget', forget ? { forget } : {}),
    people: () => get('/people'),
    setRemoved: (person, removed) => get(`/people/${person}`, { removed }),
    // Never repeated automatically: a second "create" would make a second match.
    create: (options) => send('/matches', options, 0),
    join: (id, options) => send(`/matches/${id}/join`, options),
    start: (id) => send(`/matches/${id}/start`, {}),
    act: (id, turn, action) => send(`/matches/${id}/act`, { id: crypto.randomUUID(), turn, action }),
    chat: (id, request) => get(`/matches/${id}/chat`, request),
    watch(id, on, onConnection, onRefused, onChat) {
      let socket: WebSocket | null = null;
      let stopped = false;
      let wait = 500;
      let timer: ReturnType<typeof setTimeout> | undefined;
      newest.delete(id);
      listeners.set(id, on);
      const look = async () => {
        const reply = await send(`/matches/${id}`, undefined, 0);
        if (stopped || reply.ok || !FINAL.includes(reply.error)) return;
        stop();
        onRefused(reply.error);
      };
      const connect = async () => {
        clearTimeout(timer);
        if (stopped || (socket && socket.readyState <= WebSocket.OPEN)) return;
        try {
          const url = address(`/matches/${id}/live`).replace(/^http/, 'ws');
          const pass = await token();
          if (stopped) return;
          const ws = new WebSocket(url, ['strata', pass]);
          socket = ws;
          ws.onopen = () => {
            wait = 500;
            onConnection(true);
          };
          ws.onmessage = (e) => {
            const { at, update, chat } = JSON.parse(e.data as string) as {
              at: number;
              update?: Update;
              chat?: ChatNews;
            };
            if (chat && !stopped) onChat?.(chat, at);
            if (update && fresh(id, at)) on(update);
          };
          ws.onclose = () => {
            // An old connection closing late must not disturb the one that replaced it.
            if (socket !== ws) return;
            retry();
            // The server may have refused us for good, which a live connection cannot say.
            void look();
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
        void look();
      };
      document.addEventListener('visibilitychange', wake);
      const stop = () => {
        stopped = true;
        clearTimeout(timer);
        listeners.delete(id);
        document.removeEventListener('visibilitychange', wake);
        socket?.close();
      };
      void look();
      void connect();
      return stop;
    },
  };
}
