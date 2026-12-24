/**
 * Prints a short code for this version of the rules. The server and the app are both built with it, so an app
 * that would misunderstand the server is asked to update instead. It changes by itself with the rules.
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const files = execFileSync('git', ['ls-files', 'packages/engine/src', 'packages/match/src'], { cwd: root })
  .toString()
  .trim()
  .split('\n')
  .sort();
const hash = createHash('sha256');
for (const file of files) hash.update(`${file}\n`).update(readFileSync(root + file));
console.log(hash.digest('hex').slice(0, 12));
