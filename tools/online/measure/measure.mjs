/**
 * Measures how long ending a turn takes on Cloudflare's free plan. Puts up a throwaway server, plays a match of
 * one player and four bots, reads the computing time Cloudflare reports, and takes the server down again.
 * GitHub runs it from .github/workflows/measure.yml. Needs CLOUDFLARE_API_TOKEN.
 */
import { spawn, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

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
  const get = (path) => fetch(url + path, { headers: { 'X-Key': key }, signal: AbortSignal.timeout(30_000) });
  for (let i = 0; !(await get('/new').catch(() => null))?.ok; i++) {
    if (i > 40) throw new Error('The server did not start answering');
    await pause(3000);
  }

  let log = '';
  tail = spawn(process.execPath, [cli, 'tail', 'strata-measure', '--format', 'json'], { cwd });
  tail.stdout.on('data', (d) => {
    log += d;
  });
  await pause(6000);

  const waits = [];
  let failures = 0;
  let turn = 1;
  while (turn <= TURNS && failures < 20) {
    const started = performance.now();
    const response = await get(`/${turn}`).catch(() => null);
    const now = response?.ok ? (await response.json()).turn : null;
    if (now === turn + 1) {
      waits.push(performance.now() - started);
      turn = now;
    } else {
      failures++;
      await pause(500);
    }
  }
  await pause(5000);
  say(`Played ${turn - 1} turns with ${failures} failures. Wait for the player: ${spread(waits)}.`);

  // Events come one after another as indented JSON, so each one ends with a brace at the start of a line.
  const events = log
    .split(/^(?<=\})\s*$|(?<=^\})/m)
    .map((text) => text.trim())
    .filter((text) => text.startsWith('{'))
    .map((text) => JSON.parse(text));
  const matches = events.filter(
    (e) => e.entrypoint === 'MatchObject' || e.executionModel === 'durableObject',
  );
  const outcomes = Object.entries(Object.groupBy(events, (e) => e.outcome)).map(
    ([k, v]) => `${k} ${v.length}`,
  );
  say(`Events: ${events.length}, of which ${matches.length} in the match. Outcomes: ${outcomes.join(', ')}.`);
  if (matches.length) say(`Computing time per turn: ${spread(matches.map((e) => e.cpuTime))}.`);
} finally {
  tail?.kill();
  rmSync(secrets, { force: true });
  const gone = wrangler('delete', '--force');
  if (gone.status !== 0)
    console.log(`::warning::Could not delete strata-measure: ${gone.stderr.slice(-300)}`);
}
