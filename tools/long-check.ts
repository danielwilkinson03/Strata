/**
 * Plays whole online matches against a real copy of the server on this computer, and cuts the server off without
 * warning again and again, also in the middle of ending a turn. After every crash each player must find exactly
 * what they last saw, and no turn may be lost, repeated or replayed.
 * Usage: npm run long-check -- [speeds, such as blitz,epic] [turns between crashes]
 */
import { type ChildProcess, spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { type Action, autoTask, SPEEDS, type SpeedId, seededRng, TECH_IDS, type View } from '@strata/engine';
import type { MatchUpdate, Update } from '@strata/match';
import { planTurn } from '../packages/engine/src/bots/index.ts';

const path = (p: string) => fileURLToPath(new URL(`../${p}`, import.meta.url));
const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));
const speeds = (process.argv[2]?.split(',') ?? Object.keys(SPEEDS)) as SpeedId[];
const every = Number(process.argv[3] ?? 12);
const PLAYERS = ['ann', 'ben'];
/** More than this many plans in a turn only slows the check down. */
const MOST_ACTIONS = 12;

type Answer = { status: number; error?: string; update: Update };

class Server {
  private process: ChildProcess | null = null;
  private readonly data = mkdtempSync(join(tmpdir(), 'strata-long-'));
  private readonly port: number;
  constructor(port: number) {
    this.port = port;
  }

  async start(): Promise<void> {
    this.process = spawn(
      process.execPath,
      [
        ...[path('node_modules/wrangler/bin/wrangler.js'), 'dev', '--port', `${this.port}`],
        ...['--inspector-port', `${this.port + 1000}`, '--persist-to', this.data],
        ...['--var', 'DEV_AUTH:1', '--var', 'OWNER_EMAIL:ann@dev.invalid'],
      ],
      {
        cwd: path('packages/server'),
        stdio: 'ignore',
        // Its own group, so that everything it started can be cut off at the same moment.
        detached: true,
        env: { ...process.env, WRANGLER_SEND_METRICS: 'false' },
      },
    );
    for (let i = 0; i < 240; i++) {
      if ((await this.fetch('health').catch(() => null))?.ok) return;
      await pause(250);
    }
    throw new Error('The game server did not start');
  }
  /** Like pulling the plug: nothing gets a chance to tidy up. */
  async crash(): Promise<void> {
    const { process: running } = this;
    if (!running?.pid || running.exitCode !== null) return;
    const gone = new Promise((done) => running.once('exit', done));
    process.kill(-running.pid, 'SIGKILL');
    await gone;
  }
  async close(): Promise<void> {
    await this.crash();
    rmSync(this.data, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
  private fetch(what: string, init?: RequestInit): Promise<Response> {
    return fetch(`http://localhost:${this.port}/api/${what}`, {
      ...init,
      signal: AbortSignal.timeout(30_000),
    });
  }
  async ask(who: string, what: string, body?: unknown): Promise<Answer> {
    const response = await this.fetch(what, {
      headers: { Authorization: `Bearer dev.${who}` },
      ...(body === undefined ? {} : { method: 'POST', body: JSON.stringify(body) }),
    });
    return { status: response.status, ...((await response.json()) as Omit<Answer, 'status'>) };
  }
}

/** Ann leaves what she can to lists, a goal, and units that work alone. */
function delegate(view: View): Action[] {
  const goal = TECH_IDS.findLast((t) => !view.you.techs.includes(t));
  const city = view.cities.find((c) => c.own && c.own.queue.length < 2);
  const own = city?.own;
  const next = own?.options.find(
    ({ item }) => item.startsWith('building:') && item !== own.making && !own.queue.includes(item),
  );
  const out: Action[] = [];
  if (goal && !view.you.goal) out.push({ type: 'goal', tech: goal });
  if (city && own && next) out.push({ type: 'queue', city: city.id, items: [...own.queue, next.item] });
  for (const u of view.units)
    if (u.owner === view.seat && autoTask(u.type) && !u.auto)
      out.push({ type: 'automate', unit: u.id, on: true });
  return out;
}
const leftAlone = (view: View, a: Action): boolean =>
  a.type === 'research' ||
  (a.type === 'order' && view.units.some((u) => u.id === a.unit && autoTask(u.type) !== null));

async function play(speed: SpeedId, port: number): Promise<string> {
  const server = new Server(port);
  const rng = seededRng(port);
  const seen = new Map<string, MatchUpdate>();
  let [requests, crashes, cutShort, repeats, slowest] = [0, 0, 0, 0, 0];
  try {
    await server.start();
    const made = await server.ask('ann', 'matches', { name: 'ann', speed, bots: 'hard' });
    const { id } = made.update;
    for (const who of PLAYERS.slice(1)) await server.ask(who, `matches/${id}/join`, { name: who });
    await server.ask('ann', `matches/${id}/start`, {});

    const problem = (what: string) => new Error(`${speed}, turn ${seen.get('ann')?.view.turn}: ${what}`);
    const look = async (who: string): Promise<MatchUpdate> => {
      const { status, update } = await server.ask(who, `matches/${id}`);
      if (status !== 200 || update.kind !== 'match')
        throw problem(`${who} cannot open the match (${status})`);
      return update;
    };
    const act = async (who: string, request: { id: string; turn: number; action: unknown }) => {
      const started = performance.now();
      const answer = await server.ask(who, `matches/${id}/act`, request);
      slowest = Math.max(slowest, performance.now() - started);
      requests++;
      if (answer.update?.kind === 'match') seen.set(who, answer.update);
      return answer;
    };
    /** Everything a player was shown must still be there, to the last detail. */
    const compare = async (when: string) => {
      for (const who of PLAYERS) {
        const now = await look(who);
        if (JSON.stringify(now) !== JSON.stringify(seen.get(who)))
          throw problem(`${who} no longer sees what they saw ${when}`);
      }
    };
    const refresh = async () => {
      for (const who of PLAYERS) seen.set(who, await look(who));
    };

    const fallen = () =>
      PLAYERS.every((who) => {
        const { view } = seen.get(who)!;
        return !view.players[view.seat]!.alive;
      });

    await refresh();
    for (let turn = 1; !seen.get('ann')!.view.ending; turn++) {
      if (seen.get('ann')!.view.turn !== turn) throw problem(`expected turn ${turn}`);
      for (const who of PLAYERS) {
        const { view } = seen.get(who)!;
        if (!view.players[view.seat]!.alive) continue;
        const plan = [
          ...(who === 'ann' ? delegate(view) : []),
          ...planTurn(view, rng, 'play').filter((a) => who !== 'ann' || !leftAlone(view, a)),
        ].slice(0, MOST_ACTIONS);
        for (const [n, action] of plan.entries()) {
          const request = { id: `${who}-turn-${turn}-${n}`, turn, action };
          const { status } = await act(who, request);
          if (status !== 200 && status !== 409) throw problem(`an action was answered with ${status}`);
          // Now and then the phone never hears back and sends the same thing again.
          if (status === 200 && n % 9 === 4) {
            const before = JSON.stringify(seen.get(who));
            await act(who, request);
            repeats++;
            if (JSON.stringify(seen.get(who)) !== before) throw problem('a repeated action counted twice');
          }
        }
      }
      const living = PLAYERS.filter((who) => {
        const { view } = seen.get(who)!;
        return view.players[view.seat]!.alive;
      });
      const all = living.length === PLAYERS.length;
      // Part of the match is a match night, which must survive the crashes like everything else.
      if (all && (turn === every - 2 || turn === every * 3 + 2))
        // Either of them can end it.
        for (const who of turn < every ? PLAYERS : ['ben']) {
          const change =
            turn < every
              ? { do: 'propose', minutes: 30 }
              : { do: 'stop', night: (await look(who)).night?.id ?? '' };
          const { status } = await server.ask(who, `matches/${id}/night`, {
            id: `${who}-night-${turn}`,
            change,
          });
          if (status !== 200) throw problem(`the match night was answered with ${status}`);
          await refresh();
        }
      if (all && (seen.get('ann')!.night?.on ?? false) !== (turn >= every - 2 && turn < every * 3 + 2))
        throw problem('the match night did not start or stop as agreed');
      const confirm = (who: string) =>
        act(who, { id: `${who}-turn-${turn}-done`, turn, action: { type: 'confirm' } });

      if (turn % every === 0) {
        await refresh();
        await server.crash();
        await server.start();
        await compare('before a crash while planning');
        crashes++;
      }
      if (turn % every === Math.floor(every / 2)) {
        // Everyone confirms at once and the power goes while the turn is being worked out.
        const sent = Promise.allSettled(living.map(confirm));
        await pause(rng() * 120);
        await server.crash();
        for (const s of await sent) if (s.status === 'rejected') cutShort++;
        await server.start();
        crashes++;
      }
      // Sent again, as the app does. Whoever got through before the crash is not counted twice.
      for (const answer of await Promise.all(living.map(confirm)))
        if (answer.status !== 200) throw problem(`a confirmation was answered with ${answer.error}`);
      for (let i = 0; ; i++) {
        await refresh();
        const { view } = seen.get('ann')!;
        // With both of them conquered, nobody is waited for and the bots play on at once.
        if (view.turn === turn + 1 || view.ending || fallen()) break;
        if (view.turn !== turn || i > 200) {
          const people = PLAYERS.map((who) => {
            const { view: v, waitingFor } = seen.get(who)!;
            return `${who} is ${v.players[v.seat]!.alive ? 'alive' : 'out'} on turn ${v.turn}, waiting for [${waitingFor}]`;
          });
          throw problem(`turn ${turn} did not end properly after ${i} looks: ${people.join('; ')}`);
        }
        await pause(100);
      }
      if (!fallen()) continue;
      for (let i = 0; !seen.get('ann')!.view.ending; i++) {
        if (i > 600) throw problem('the bots did not finish the match');
        await pause(500);
        await refresh();
      }
    }
    // The other one may have looked just before the end.
    await refresh();
    await server.crash();
    await server.start();
    await compare('at the end of the match');
    const { view } = seen.get('ann')!;
    return `${speed}: ${view.turn} turns, ${requests} requests, ${repeats} sent twice, ${crashes} crashes (${cutShort} answers cut short), slowest answer ${Math.round(slowest)} ms. Nothing was lost.`;
  } finally {
    await server.close();
  }
}

const results = await Promise.allSettled(speeds.map((speed, i) => play(speed, 8800 + i)));
for (const r of results) console.log(r.status === 'fulfilled' ? r.value : `FAILED ${r.reason?.stack}`);
process.exit(results.some((r) => r.status === 'rejected') ? 1 : 0);
