/**
 * Measures how long ending a turn takes on Cloudflare's free plan. Puts up a throwaway server, plays a match of
 * five bots, one of them sending its moves from here as a phone would, reads the computing time Cloudflare reports, and takes the server down again.
 * GitHub runs it from .github/workflows/measure.yml. Needs CLOUDFLARE_API_TOKEN.
 */
import { spawn, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { planTurn } from '../../../packages/engine/src/bots/index.ts';
import { secureRng } from '../../../packages/engine/src/index.ts';

const TURNS = 150;
const cwd = fileURLToPath(new URL('.', import.meta.url));
const cli = fileURLToPath(new URL('../../../node_modules/wrangler/bin/wrangler.js', import.meta.url));
const wrangler = (...args) => spawnSync(process.execPath, [cli, ...args], { cwd, encoding: 'utf8' });
const pause = (ms) => new Promise((done) => setTimeout(done, ms));
const say = (text) => console.log(`::notice title=Turn time on Cloudflare::${text}`);
const spread = (list) => {
  const sorted = [...list].sort((a, b) => a - b);
  const at = (part) => Math.round(sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * part))]);
  return `middle ${at(0.5)} ms, slowest tenth ${at(0.9)} ms, slowest ${at(1)} ms`;
};

const key = randomBytes(16).toString('hex');
const secrets = join(tmpdir(), 'measure-secrets.json');
writeFileSync(secrets, JSON.stringify({ KEY: key }));
let tail;
try {
  const deployed = wrangler('deploy', '--secrets-file', secrets);
  const url = /https:\/\/strata-measure\.[\w.-]+/.exec(deployed.stdout)?.[0];
  if (!url) throw new Error(`Could not put up the server: ${deployed.stderr.slice(-600)}`);
  /** Why the last request got no good answer. */
  let trouble = '';
  const send = async (path, body = {}) => {
    trouble = '';
    const response = await fetch(url + path, {
      method: 'POST',
      headers: { 'X-Key': key },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(30_000),
    }).catch((error) => {
      trouble = String(error);
    });
    if (response?.ok) return response.json();
    if (response) trouble = `HTTP ${response.status} ${(await response.text()).slice(0, 200)}`;
    return null;
  };
  let view;
  for (let i = 0; !view; i++) {
    if (i > 40) throw new Error('The server did not start answering');
    view = (await send('/new'))?.view;
    if (!view) await pause(3000);
  }

  let log = '';
  tail = spawn(process.execPath, [cli, 'tail', 'strata-measure', '--format', 'json'], { cwd });
  tail.stdout.on('data', (d) => {
    log += d;
  });
  await pause(6000);

  const waits = [];
  let failures = 0;
  let lost = 0;
  while (view.turn <= TURNS && failures < 5 && view.players[0].alive) {
    const { turn } = view;
    // The bot's moves go first, so that the clock only runs for the confirmation that ends the turn.
    const moves = planTurn(view, secureRng(), 'cover').filter((a) => a.type !== 'confirm');
    await send('/play', { turn, actions: moves });
    const started = performance.now();
    const update = await send('/play', { turn, actions: [{ type: 'confirm' }] });
    // A new web address answers "not found" now and then for its first few minutes. That is not the match.
    if (trouble.startsWith('HTTP 404') && lost++ < 60) {
      await pause(2000);
      continue;
    }
    if (update?.view.turn > turn) {
      waits.push(performance.now() - started);
      view = update.view;
    } else {
      failures++;
      say(`Turn ${turn} did not end: ${trouble || JSON.stringify(update?.refused ?? 'no reason given')}`);
      await pause(1000);
    }
  }
  await pause(5000);
  say(`Played ${view.turn - 1} turns with ${failures} failures. Wait for the player: ${spread(waits)}.`);

  // Events come one after another as indented JSON, so each one ends with a brace at the start of a line.
  const events = log
    .split(/^(?<=\})\s*$|(?<=^\})/m)
    .map((text) => text.trim())
    .filter((text) => text.startsWith('{'))
    .map((text) => JSON.parse(text));
  const matches = events.filter(
    (e) =>
      e.entrypoint === 'MatchObject' || (e.executionModel === 'durableObject' && e.entrypoint !== 'Listener'),
  );
  const outcomes = Object.entries(Object.groupBy(events, (e) => e.outcome)).map(
    ([k, v]) => `${k} ${v.length}`,
  );
  say(`Events: ${events.length}, of which ${matches.length} in the match. Outcomes: ${outcomes.join(', ')}.`);
  const errors = events.flatMap((e) => [
    ...(e.exceptions ?? []).map((x) => `${x.name}: ${x.message}`),
    ...(e.logs ?? []).filter((l) => l.level === 'error').map((l) => l.message.map(String).join(' ')),
  ]);
  for (const error of new Set(errors)) say(`The server logged: ${error.slice(0, 400)}`);
  // Ending a turn is by far the heaviest thing a match does, so the heaviest events are the turns.
  const heavy = matches.map((e) => e.cpuTime).sort((x, y) => y - x);
  if (heavy.length) say(`Computing time per turn: ${spread(heavy.slice(0, waits.length))}.`);
  if (failures >= 5 || !waits.length || !heavy.length)
    throw new Error('The match got stuck or nothing was measured');
} finally {
  tail?.kill();
  rmSync(secrets, { force: true });
  const gone = wrangler('delete', '--force');
  if (gone.status !== 0)
    console.log(`::warning::Could not delete strata-measure: ${gone.stderr.slice(-300)}`);
}
