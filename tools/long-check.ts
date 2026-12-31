/**
 * Plays whole online matches against a real copy of the server on this computer, and cuts the server off without
 * warning again and again, also in the middle of ending a turn. After every crash each player must find exactly
 * what they last saw, and no turn may be lost, repeated or replayed.
 * If something goes wrong, everything needed to find out why is kept in `long-check-failures`: the last requests
 * with their answers, the server's own log, its database, and whether the match could still go on.
 * Usage: npm run long-check -- [speeds, such as blitz,epic] [turns between crashes] [defeat]
 * With `defeat`, one of the two founds a city and then never defends it, so that a real defeat and taking over a
 * town are played online too. If by chance nobody conquers them, it plays another match, up to five in all.
 */
import { type ChildProcess, spawn } from 'node:child_process';
import {
  appendFileSync,
  closeSync,
  cpSync,
  mkdirSync,
  mkdtempSync,
  openSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { type Action, autoTask, SPEEDS, type SpeedId, seededRng, TECH_IDS, type View } from '@strata/engine';
import type { Hall, MatchUpdate, Update } from '@strata/match';
import { planTurn } from '../packages/engine/src/bots/index.ts';

const path = (p: string) => fileURLToPath(new URL(`../${p}`, import.meta.url));
const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));
const speeds = (process.argv[2]?.split(',') ?? Object.keys(SPEEDS)) as SpeedId[];
const every = Number(process.argv[3] ?? 12);
const PLAYERS = ['ann', 'ben'];
const beaten = process.argv[4] === 'defeat' ? 'ben' : null;
/** More than this many plans in a turn only slows the check down. */
const MOST_ACTIONS = 12;

/** How many of the last requests are kept for the report of a failure. */
const KEPT = 60;

type Answer = { status: number; error?: string; update: Update; hall?: Hall };

class Server {
  private process: ChildProcess | null = null;
  private readonly data = mkdtempSync(join(tmpdir(), 'strata-long-'));
  private readonly port: number;
  /** What happened last, oldest first. */
  private noted: { at: string; text: string; times: number }[] = [];
  constructor(port: number) {
    this.port = port;
  }
  note(text: string): void {
    // Asking both players again and again whether the turn has ended must not push out what came before.
    const same = this.noted.slice(-2).find((n) => n.text === text);
    if (same) same.times++;
    else this.noted.push({ at: new Date().toISOString(), text, times: 1 });
    if (this.noted.length > KEPT) this.noted.shift();
  }
  /** Hands over the notes so far and starts afresh. */
  takeNotes(): string[] {
    const notes = this.noted.map((n) => `${n.at} ${n.text}${n.times > 1 ? ` (${n.times} times)` : ''}`);
    this.noted = [];
    return notes;
  }

  async start(): Promise<void> {
    this.note('server starts');
    const log = openSync(join(this.data, 'server.log'), 'a');
    this.process = spawn(
      process.execPath,
      [
        ...[path('node_modules/wrangler/bin/wrangler.js'), 'dev', '--port', `${this.port}`],
        ...['--inspector-port', `${this.port + 1000}`, '--persist-to', this.data],
        ...['--var', 'DEV_AUTH:1', '--var', 'OWNER_EMAIL:ann@dev.invalid'],
      ],
      {
        cwd: path('packages/server'),
        stdio: ['ignore', log, log],
        // Its own group, so that everything it started can be cut off at the same moment.
        detached: true,
        env: { ...process.env, WRANGLER_SEND_METRICS: 'false' },
      },
    );
    closeSync(log);
    for (let i = 0; i < 240; i++) {
      if ((await this.fetch('health').catch(() => null))?.ok) return this.note('server is up');
      await pause(250);
    }
    throw new Error('The game server did not start');
  }
  /** Like pulling the plug: nothing gets a chance to tidy up. */
  async crash(): Promise<void> {
    const { process: running } = this;
    if (!running?.pid || running.exitCode !== null || running.signalCode !== null) return;
    const gone = new Promise((done) => running.once('exit', done));
    process.kill(-running.pid, 'SIGKILL');
    await gone;
    this.note('server was cut off');
  }
  /** Keeps the database and the server's log. Call it while the server is off. */
  keep(folder: string): void {
    cpSync(this.data, folder, { recursive: true });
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
    const asked = `${who} ${what}${body === undefined ? '' : ` ${JSON.stringify(body)}`}`;
    let text = '';
    try {
      const response = await this.fetch(what, {
        headers: { Authorization: `Bearer dev.${who}` },
        ...(body === undefined ? {} : { method: 'POST', body: JSON.stringify(body) }),
      });
      text = await response.text();
      const answer = { status: response.status, ...(JSON.parse(text) as Omit<Answer, 'status'>) };
      const turn = answer.update?.kind === 'match' ? `, sees turn ${answer.update.view.turn}` : '';
      this.note(`${asked} -> ${answer.status} ${answer.error ?? 'ok'}${turn}`);
      return answer;
    } catch (error) {
      this.note(`${asked} -> no answer: ${error} ${text.slice(0, 200)}`);
      throw error;
    }
  }
}

/** Ann leaves what she can to lists, a goal, and units that work alone. */
function delegate(view: View): Action[] {
  const goal = TECH_IDS.findLast((t) => !view.you.techs.includes(t));
  const city = view.cities.find((c) => c.own && !c.own.small && c.own.queue.length < 2);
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

/** What a player does who means to be conquered: a first city, and nobody to defend it. */
const givesUp = (view: View, a: Action): boolean =>
  !view.cities.some((c) => c.own) && a.type === 'order' && view.units.some((u) => u.id === a.unit);

/** Whether the match waits for this player: they have a country, or have just lost it and may choose a town. */
const plays = (view: View): boolean =>
  view.players[view.seat]!.alive || (!!view.you.lead && !view.you.confirmed);

/** After a failure: whether the players could simply have gone on, once the server has been restarted. */
async function goesOn(server: Server, id: string): Promise<string> {
  try {
    await server.crash();
    await server.start();
    const look = async (who: string) => {
      const { status, error, update } = await server.ask(who, `matches/${id}`);
      if (update?.kind !== 'match') throw new Error(`${who} cannot open the match: ${status} ${error}`);
      return update.view;
    };
    const { turn, ending } = await look('ann');
    if (ending) return 'The match was already over, and still opens.';
    for (const who of PLAYERS) {
      const view = await look(who);
      if (!plays(view) || view.you.confirmed) continue;
      const request = { id: `${who}-goes-on-${turn}`, turn: view.turn, action: { type: 'confirm' } };
      await server.ask(who, `matches/${id}/act`, request);
    }
    // Longer than the server waits before it tries a turn that failed again.
    for (let i = 0; i < 60; i++) {
      const now = await look('ann');
      if (now.turn > turn || now.ending) return `The match could go on: turn ${turn} ended normally.`;
      await pause(500);
    }
    return `THE MATCH IS STUCK at turn ${turn}.`;
  } catch (error) {
    return `THE MATCH COULD NOT GO ON: ${error}`;
  }
}

/** Keeps everything that could explain a failure, and says where. Whatever goes wrong here, the failure is told. */
async function report(server: Server, speed: SpeedId, id: string, error: unknown): Promise<Error> {
  const notes = server.takeNotes();
  const last = notes.slice(-6).map((n) => `  ${n.slice(0, 300)}`);
  const lines = [String(error)];
  try {
    const folder = path(`long-check-failures/${speed}-${new Date().toISOString().replace(/[:.]/g, '-')}`);
    const file = join(folder, 'report.txt');
    const stack = error instanceof Error ? error.stack : String(error);
    mkdirSync(folder, { recursive: true });
    writeFileSync(file, [stack, 'Last requests:', ...notes, ''].join('\n'));
    lines.push(`Everything known about it is in ${folder}`);
    await server.crash();
    // As it was when it went wrong, before anything below changes it.
    server.keep(join(folder, 'data'));
    const verdict = id ? await goesOn(server, id) : 'The match never started.';
    lines.push(verdict);
    appendFileSync(file, [verdict, 'Afterwards:', ...server.takeNotes(), ''].join('\n'));
  } catch (problem) {
    lines.push(`The report is not complete: ${problem}`);
  }
  return new Error([...lines, 'Last requests:', ...last].join('\n'));
}

/** Plays one match and says how it went. Null if all was well, but the defeat it was meant to have never came. */
async function play(speed: SpeedId, port: number): Promise<string | null> {
  const server = new Server(port);
  const rng = seededRng(port);
  const seen = new Map<string, MatchUpdate>();
  let [requests, crashes, cutShort, repeats, slowest, defeats] = [0, 0, 0, 0, 0, 0];
  let id = '';
  try {
    await server.start();
    const made = await server.ask('ann', 'matches', { name: 'ann', speed, bots: 'hard' });
    id = made.update.id;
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

    const fallen = () => PLAYERS.every((who) => !plays(seen.get(who)!.view));

    await refresh();
    for (let turn = 1; !seen.get('ann')!.view.ending; turn++) {
      if (seen.get('ann')!.view.turn !== turn) throw problem(`expected turn ${turn}`);
      for (const who of PLAYERS) {
        const { view } = seen.get(who)!;
        if (!view.players[view.seat]!.alive) {
          const { lead } = view.you;
          if (!lead?.open) continue;
          const action = { type: 'lead-town', town: lead.any ? 'any' : lead.towns[0] };
          const { status, error } = await act(who, { id: `${who}-turn-${turn}-lead`, turn, action });
          if (status !== 200) throw problem(`choosing a town was answered with ${status} ${error}`);
          defeats++;
          continue;
        }
        const plan: Action[] = [
          ...(who === 'ann' ? delegate(view) : []),
          ...planTurn(view, rng, 'play').filter((a) => who !== 'ann' || !leftAlone(view, a)),
        ]
          .filter((a) => who !== beaten || givesUp(view, a))
          .slice(0, MOST_ACTIONS);
        for (const [n, action] of plan.entries()) {
          const request = { id: `${who}-turn-${turn}-${n}`, turn, action };
          const { status, error } = await act(who, request);
          if (status !== 200 && status !== 409)
            throw problem(`an action was answered with ${status} ${error}: ${JSON.stringify(action)}`);
          // Now and then the phone never hears back and sends the same thing again.
          if (status === 200 && n % 9 === 4) {
            const before = JSON.stringify(seen.get(who));
            await act(who, request);
            repeats++;
            if (JSON.stringify(seen.get(who)) !== before) throw problem('a repeated action counted twice');
          }
        }
      }
      const living = PLAYERS.filter((who) => plays(seen.get(who)!.view));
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
        if (answer.status !== 200)
          throw problem(`a confirmation was answered with ${answer.status} ${answer.error}`);
      for (let i = 0; ; i++) {
        await refresh();
        const { view } = seen.get('ann')!;
        // With both of them conquered, nobody is waited for and the bots play on at once.
        if (view.turn === turn + 1 || view.ending || fallen()) break;
        if (view.turn !== turn || i > 200) {
          const people = PLAYERS.map((who) => {
            const { view: v, waitingFor } = seen.get(who)!;
            return `${who} is ${plays(v) ? 'alive' : 'out'} on turn ${v.turn}, waiting for [${waitingFor}]`;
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
    if (view.story?.frames[0]?.t !== 1) throw problem('the story of the match is not whole');
    // Even if the server was cut off before the hall of fame heard of it, and only once however often one looks.
    for (const who of PLAYERS) {
      const { status, hall } = await server.ask(who, 'fame');
      if (
        status !== 200 ||
        hall?.total !== 1 ||
        hall.matches[0]?.players[0]?.score !== view.ending!.scores[view.ending!.winner]
      )
        throw problem(`the hall of fame shows ${who} something else: ${status} ${JSON.stringify(hall)}`);
    }
    if (beaten && !defeats) return null;
    return `${speed}: ${view.turn} turns, ${requests} requests, ${repeats} sent twice, ${crashes} crashes (${cutShort} answers cut short), ${defeats} defeats, slowest answer ${Math.round(slowest)} ms. Nothing was lost.`;
  } catch (error) {
    throw await report(server, speed, id, error);
  } finally {
    await server.close();
  }
}

/** Only a missing defeat is tried again. Anything that went wrong counts at once. */
async function playUntilBeaten(speed: SpeedId, port: number): Promise<string> {
  for (let tries = 1; tries <= 5; tries++) {
    const result = await play(speed, port + tries * 100);
    if (result) return result;
    console.log(`${speed}: nothing was lost, but nobody conquered ${beaten}. Playing another match.`);
  }
  throw new Error(`${speed}: nobody conquered ${beaten} in five matches`);
}

const results = await Promise.allSettled(speeds.map((speed, i) => playUntilBeaten(speed, 8800 + i)));
for (const r of results) console.log(r.status === 'fulfilled' ? r.value : `FAILED ${r.reason?.message}`);
process.exit(results.some((r) => r.status === 'rejected') ? 1 : 0);
