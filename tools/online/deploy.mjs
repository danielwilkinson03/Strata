/**
 * Puts the current server online and waits until the new version answers. GitHub runs it after every check on
 * main has passed. Matches live in Cloudflare's database, so replacing the server does not touch them, and a
 * turn that was being worked out carries on by itself.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { backupKey } from '../../packages/server/src/backup-key.ts';
import { askBackups } from './backups.mjs';
import { VERSION } from './version.mjs';

const { OWNER_EMAIL, SERVER, FIREBASE_PROJECT_ID, FIREBASE_SERVICE_ACCOUNT, TEST_SIGNING_KEY } = process.env;
if (!OWNER_EMAIL || !SERVER || !FIREBASE_PROJECT_ID || !FIREBASE_SERVICE_ACCOUNT || !TEST_SIGNING_KEY)
  throw new Error('Something the server needs is missing');
/** Different every time, because an update of only the server leaves the rules version as it was. */
const release = randomUUID();
const path = (p) => fileURLToPath(new URL(p, import.meta.url));
const rules = execFileSync(process.execPath, [path('rules-version.mjs')])
  .toString()
  .trim();

const secrets = join(tmpdir(), 'server-secrets.json');
try {
  const values = {
    OWNER_EMAIL: OWNER_EMAIL.trim(),
    FIREBASE_SERVICE_ACCOUNT,
    BACKUP_KEY: await backupKey(TEST_SIGNING_KEY),
  };
  writeFileSync(secrets, JSON.stringify(values), { mode: 0o600 });
  const { status } = spawnSync(
    process.execPath,
    [
      path('../../node_modules/wrangler/bin/wrangler.js'),
      'deploy',
      '--secrets-file',
      secrets,
      '--var',
      `FIREBASE_PROJECT_ID:${FIREBASE_PROJECT_ID}`,
      '--var',
      `RULES_VERSION:${rules}`,
      '--var',
      `RELEASE:${release}`,
      '--var',
      `VERSION:${VERSION}`,
    ],
    { cwd: path('../../packages/server'), stdio: 'inherit' },
  );
  if (status !== 0) throw new Error('Cloudflare did not accept the new server');
} finally {
  rmSync(secrets, { force: true });
}

// A brand-new address can take a few minutes to start working. While Cloudflare switches over, the old and the new
// server take turns answering, so the new one has to answer several times in a row. Without a sign-in, it must
// refuse to say anything.
const ask = (path, headers = {}) => fetch(`${SERVER}/api/${path}`, { headers }).catch(() => null);
for (let tries = 0, inARow = 0; inARow < 5; tries++) {
  if (tries >= 90) throw new Error('The new server is not answering');
  const health = await ask('health')
    .then((r) => r?.json())
    .catch(() => null);
  const open = await ask(`matches?rules=${rules}`, { Authorization: 'Bearer dev.ann' });
  if (open?.ok) throw new Error('The server let in someone who is not signed in');
  inARow = health?.release === release && open?.status === 401 ? inARow + 1 : 0;
  await new Promise((done) => setTimeout(done, inARow ? 1000 : 4000));
}
console.log('The new server is live.');

// Also starts the first round of backups after an update. Trouble with backups does not undo the release: the
// daily check fails until it is solved.
const backups = await askBackups(SERVER, 'status').catch((error) => ({
  state: 'unknown',
  problems: [error.message],
}));
console.log(`Backups: ${JSON.stringify(backups)}`);
if (backups.state !== 'ok')
  console.log(`::warning title=Backups::${backups.problems.join('. ') || 'Switched off'}`);
