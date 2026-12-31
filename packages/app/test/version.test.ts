import { afterEach, expect, it, vi } from 'vitest';
// @ts-expect-error: a plain script
import { guard, VERSION, whatIsNew } from '../../../tools/online/version.mjs';
import { isNewer, newerVersion } from '../src/online/version.ts';

afterEach(() => vi.unstubAllGlobals());

it('knows a newer version from an older one', () => {
  expect(isNewer('1.1.1', '1.1.0')).toBe(true);
  expect(isNewer('1.10.0', '1.9.3')).toBe(true);
  expect(isNewer('2.0.0', '1.9.9')).toBe(true);
  expect(isNewer('1.1.0', '1.1.0')).toBe(false);
  expect(isNewer('1.0.9', '1.1.0')).toBe(false);
  for (const odd of ['', 'undefined', 'test-build', '1.2']) expect(isNewer(odd, '1.1.0')).toBe(false);
});

it('looks where the player would get the new version', async () => {
  const answers: Record<string, unknown> = {
    '/version.json': { version: '1.2.0' },
    'https://api.github.com/repos/danielwilkinson03/Strata/releases/latest': { tag_name: 'v1.3.0' },
  };
  vi.stubGlobal('fetch', async (address: string) => Response.json(answers[address]));
  expect(await newerVersion(true, '1.1.0')).toBe('1.2.0');
  expect(await newerVersion(false, '1.1.0')).toBe('1.3.0');
  expect(await newerVersion(false, '1.3.0')).toBe(null);
  vi.stubGlobal('fetch', async () => new Response('Too many requests', { status: 403 }));
  expect(await newerVersion(false, '1.1.0')).toBe(null);
  vi.stubGlobal('fetch', async () => Promise.reject(new TypeError('offline')));
  expect(await newerVersion(true, '1.1.0')).toBe(null);
});

it('never lets an old build replace a newer release', () => {
  const out = (tag_name: string, target_commitish: string) => ({ tag_name, target_commitish });
  const list = [out('test-build', 'main'), out('v1.9.0', 'a')];
  expect(() => guard(list, 'b', '1.10.0')).not.toThrow();
  // Running the rest of the same release again is fine.
  expect(() => guard([...list, out('v1.10.0', 'b')], 'b', '1.10.0')).not.toThrow();
  expect(() => guard([...list, out('v1.10.0', 'c')], 'b', '1.10.0')).toThrow(/out already/);
  expect(() => guard([...list, out('v2.0.0', 'c')], 'b', '1.10.0')).toThrow(/out already/);
});

it('says what is new in the version it makes', () => {
  expect(isNewer(VERSION, '1.0.390')).toBe(true);
  expect(whatIsNew().length).toBeGreaterThan(20);
});
