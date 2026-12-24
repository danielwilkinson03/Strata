/**
 * Checks the live server's backups, or puts back matches it has lost. GitHub runs it from
 * .github/workflows/backups.yml. The log is public, so the server only ever answers with counts.
 * Needs CLOUDFLARE_API_TOKEN and TEST_SIGNING_KEY.
 */
import { adminToken, backupKey } from '../../packages/server/src/backup-key.ts';
import { serverAddress } from './cloudflare.mjs';

const pause = (ms) => new Promise((done) => setTimeout(done, ms));

export async function askBackups(server, chore, body = {}) {
  const token = await adminToken(await backupKey(process.env.TEST_SIGNING_KEY));
  let trouble;
  for (let i = 0; i < 5; i++) {
    if (i) await pause(10_000);
    const response = await fetch(`${server}/api/backups/${chore}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(120_000),
    }).catch(() => null);
    if (response?.ok) return response.json();
    trouble = response?.status ?? 'no answer';
  }
  throw new Error(`The server did not answer about backups (${trouble})`);
}

async function check(server) {
  const found = await askBackups(server, 'check');
  console.log(JSON.stringify(found, null, 2));
  if (found.state !== 'ok') throw new Error(found.problems.join('. ') || 'Backups are switched off');
  console.log(
    `::notice title=Backups are fine::${found.matches} matches backed up, ${found.rehearsed} tested.`,
  );
}

async function restore(server) {
  const total = { restored: 0, kept: 0, people: 0, older: 0, failed: 0, locked: 0 };
  let page;
  do {
    const { next, ...some } = await askBackups(server, 'restore', page ? { page } : {});
    for (const [what, n] of Object.entries(some)) total[what] += n;
    page = next;
  } while (page);
  console.log(
    `::notice title=Restore finished::Put back ${total.restored} matches and ${total.people} friends. ${total.kept} matches were fine and left alone.`,
  );
  if (total.older)
    console.log(
      `::warning::${total.older} matches lost a turn or more, because their newest backup was damaged`,
    );
  if (total.locked)
    throw new Error(
      `${total.locked} backups were made with another key. Set TEST_SIGNING_KEY to the old one`,
    );
  if (total.failed) throw new Error(`${total.failed} backups could not be put back`);
}

if (import.meta.main) await (process.argv[2] === 'restore' ? restore : check)(await serverAddress());
