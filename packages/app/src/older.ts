/**
 * What the browser inside older phones lacks, so that the game runs there too: `Map.groupBy` came with version 117 of
 * Android's, and with iOS 17.4. Must be the first import in main.tsx. `npm run web-check old` plays in an old one.
 */
export function groupBy<T, K>(items: Iterable<T>, keyOf: (item: T, index: number) => K): Map<K, T[]> {
  const groups = new Map<K, T[]>();
  let index = 0;
  for (const item of items) {
    const key = keyOf(item, index++);
    const group = groups.get(key);
    if (group) group.push(item);
    else groups.set(key, [item]);
  }
  return groups;
}

if (!('groupBy' in Map)) Object.defineProperty(Map, 'groupBy', { value: groupBy, writable: true });
