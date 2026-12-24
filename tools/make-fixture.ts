/** Saves a match in the current format to the test fixtures. Run once per save version, before changing it. */
import { existsSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { createMatch, nextStep, runStep, SAVE_VERSION, seededRng, serialize } from '@strata/engine';

const file = new URL(`../packages/engine/test/fixtures/match-v${SAVE_VERSION}.json.gz`, import.meta.url);
if (existsSync(file)) throw new Error('This version already has a fixture. Never replace it.');
const rng = seededRng(11);
const s = createMatch({ speed: 'standard', seats: [] }, rng);
while (s.turn < 140) runStep(s, nextStep(s)!, rng);
for (const p of s.players.slice(0, 2)) Object.assign(p, { kind: 'human', name: p.seat ? 'Ben' : 'Ann' });
writeFileSync(file, gzipSync(serialize(s)));
