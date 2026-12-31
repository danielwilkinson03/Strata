import { expect, test } from 'vitest';
import { groupBy } from '../src/older.ts';

test('sorts into groups exactly as newer browsers do', () => {
  const by = (n: number, index: number) => (index === 5 ? 'last' : n % 3);
  for (const items of [[], [4, 1, 3, 9, 7, 2], new Set([5, 6, 8])])
    expect([...groupBy(items, by)]).toEqual([...Map.groupBy(items, by)]);
});
