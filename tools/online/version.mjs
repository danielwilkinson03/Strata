/**
 * The version of the game that this copy of the repository makes, and what is new in it. The number is in
 * packages/app/package.json, and what is new in CHANGELOG.md. A merge to main that brings a number without a
 * release yet is released to everyone: see .github/workflows/build.yml.
 * Usage: node tools/online/version.mjs, or with "notes" after it for the text of the release.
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

if (process.argv[1] === fileURLToPath(import.meta.url))
  console.log(process.argv[2] === 'notes' ? NOTES(whatIsNew()) : VERSION);
