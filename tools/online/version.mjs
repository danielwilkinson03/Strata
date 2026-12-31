/**
 * The version of the game that this copy of the repository makes, and what is new in it. The number is in
 * packages/app/package.json, and what is new in CHANGELOG.md. A merge to main that brings a number without a
 * release yet is released to everyone: see .github/workflows/build.yml.
 * Usage: node tools/online/version.mjs, or with "notes" after it for the text of the release, or "guard" to stop
 * an old build from replacing a newer release.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
export const VERSION = JSON.parse(read('packages/app/package.json')).version;
if (!/^\d+\.\d+\.\d+$/.test(VERSION)) throw new Error(`"${VERSION}" is not a version such as 1.2.0`);

/** The part of CHANGELOG.md about one version. */
export function whatIsNew(version = VERSION) {
  const part = read('CHANGELOG.md')
    .split(/^## /m)
    .find((p) => p.split('\n', 1)[0].trim() === version);
  const text = part?.slice(part.indexOf('\n')).trim();
  if (!text) throw new Error(`CHANGELOG.md does not say what is new in ${version}`);
  return text;
}

const NOTES = (news) => `${news}

## Install or update
**Android:** download **Strata.apk** below on your phone and open it. If Android asks, allow your browser to install apps. If you already have Strata, install this over it and **don't uninstall the old one first**: your practice match, settings and sign-in stay.

**iPhone:** open https://stratagamedjw.firebaseapp.com in Safari, tap Share, then "Add to Home Screen". It updates by itself.

Everyone in an online match needs the newest version. Matches carry on where they were.
`;

const number = (version) => version.split('.').reduce((sum, n) => sum * 10_000 + Number(n), 0);

/** Stops if this version or a later one was released from another state of the code. */
export function guard(releases, commit, version = VERSION) {
  for (const { tag_name: tag, target_commitish: from } of releases)
    if (/^v\d+\.\d+\.\d+$/.test(tag) && number(tag.slice(1)) >= number(version) && from !== commit)
      throw new Error(`${tag} is out already, so releasing ${version} from here would undo it`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv[2] === 'guard') {
    const { GH_REPO, GH_TOKEN, GITHUB_SHA } = process.env;
    const response = await fetch(`https://api.github.com/repos/${GH_REPO}/releases?per_page=100`, {
      headers: { Authorization: `Bearer ${GH_TOKEN}` },
    });
    if (!response.ok) throw new Error(`GitHub did not list the releases: ${response.status}`);
    guard(await response.json(), GITHUB_SHA);
  } else console.log(process.argv[2] === 'notes' ? NOTES(whatIsNew()) : VERSION);
}
