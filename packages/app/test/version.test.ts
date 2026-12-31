import { expect, it } from 'vitest';
// @ts-expect-error: a plain script
import { VERSION, whatIsNew } from '../../../tools/online/version.mjs';
import { isNewer } from '../src/online/version.ts';

it('knows a newer version from an older one', () => {
  expect(isNewer('1.1.1', '1.1.0')).toBe(true);
  expect(isNewer('1.10.0', '1.9.3')).toBe(true);
  expect(isNewer('2.0.0', '1.9.9')).toBe(true);
  expect(isNewer('1.1.0', '1.1.0')).toBe(false);
  expect(isNewer('1.0.9', '1.1.0')).toBe(false);
  // Servers from before there were versions, or without one, say nothing.
  for (const odd of [undefined, null, '', 'newest', '1.2', 3]) expect(isNewer(odd, '1.1.0')).toBe(false);
});

it('says what is new in the version it makes', () => {
  expect(isNewer(VERSION, '1.0.390')).toBe(true);
  expect(whatIsNew().length).toBeGreaterThan(20);
});
